/* GA4 events for SiteKPI itself → gtag.js straight to GA4 (no Tag Manager). Design: docs/plan #analytics.
   Rule (Google API Limited Use): never send anything read from the user's GA4 — no property id or
   name, no metric values, no event names they picked, no channel names. Only SiteKPI's own keys
   (screen, button, metric / industry / goal catalog keys, period) and choices the user made. */
(function () {
  "use strict";
  window.dataLayer = window.dataLayer || [];

  function cookie(name) {
    const hit = document.cookie.split("; ").find((c) => c.startsWith(name + "="));
    return hit ? decodeURIComponent(hit.slice(name.length + 1)) : "";
  }
  const path = location.pathname;
  const isBoard = !!document.getElementById("s-l0");
  const screen = path === "/" ? "home"
    : path.startsWith("/connect") ? "connect"
    : path.startsWith("/glossary") ? "glossary"
    : path.startsWith("/samples") ? "samples"
    : path.startsWith("/builder") ? "builder"
    : path.startsWith("/settings") ? "settings"
    : path.startsWith("/sites") ? "sites"
    : path.startsWith("/policy") ? "policy"
    : path.startsWith("/terms") ? "terms"
    : isBoard ? "board" : "other";
  const connection = cookie("sk_conn") || "none"; // none · demo · live (set by the server, no ids)
  const lang = (document.documentElement.lang || "ja").slice(0, 2);

  // gtag.js is on the page only when GA4_ID is set (Cloud Run); elsewhere events stay in dataLayer for tests
  function send(command, a, b) {
    if (typeof window.gtag === "function") window.gtag(command, a, b);
    else window.dataLayer.push(Object.assign({ event: command === "event" ? a : "set" }, b || {}));
  }
  // SiteKPI's own visitor log (POST /events → HQ「SiteKPI 이용자」): the same events and params as GA4,
  // with an anonymous id cookie set by the server (sk_vid). Batched; flushed on a short timer and on pagehide.
  const queue = [];
  let flushTimer = 0;
  function flush() {
    flushTimer = 0;
    if (!queue.length) return;
    const body = JSON.stringify({ events: queue.splice(0, 20), path: path, lang: lang });
    try {
      if (!(navigator.sendBeacon && navigator.sendBeacon("/events", new Blob([body], { type: "application/json" })))) {
        fetch("/events", { method: "POST", headers: { "Content-Type": "application/json" }, body: body, keepalive: true }).catch(() => {});
      }
    } catch (e) { /* offline */ }
    if (queue.length) flush();
  }
  function log(event, params, ref) {
    if (navigator.webdriver && !window.SiteKPILogInTests) return; // headless checks don't count as visitors
    queue.push(ref ? { e: event, p: params, ref: ref } : { e: event, p: params });
    if (!flushTimer) flushTimer = setTimeout(flush, 1500);
  }
  addEventListener("pagehide", flush);
  addEventListener("visibilitychange", () => { if (document.visibilityState === "hidden") flush(); });

  // 内部 (operator) browser: open sitekpi.net/?internal=1 once (?internal=0 to undo). Every event then carries
  // internal=1, HQ leaves it out (visitlog.classify) and GA4 gets traffic_type=internal for its data filter.
  let internal = false;
  try {
    const iq = new URLSearchParams(location.search).get("internal");
    if (iq === "1") localStorage.setItem("sk_internal", "1");
    if (iq === "0") localStorage.removeItem("sk_internal");
    internal = localStorage.getItem("sk_internal") === "1";
  } catch (e) { /* private mode */ }

  function track(event, params) {
    const row = Object.assign({ screen: screen }, params || {});
    Object.keys(row).forEach((k) => { if (row[k] === undefined || row[k] === "") delete row[k]; });
    send("event", event, internal ? Object.assign({ traffic_type: "internal" }, row) : row);
    log(event, internal ? Object.assign({ internal: "1" }, row) : row);
  }
  window.SiteKPITrack = track;

  // page view for the visitor log only (GA4 counts page_view itself); referrer: other sites only, host only
  let ref = "";
  try { const r = document.referrer ? new URL(document.referrer) : null; if (r && r.host !== location.host) ref = r.origin; } catch (e) { /* bad url */ }
  // UTM tags of the landing URL (docs/marketing/UTM.md) → the visitor log, so HQ can tell 「X」 from 「直接」
  // (the X app often drops the referrer). Only SiteKPI's own tag values: short, lower-case keys.
  const pvParams = internal ? { screen: screen, internal: "1" } : { screen: screen };
  try {
    const q = new URLSearchParams(location.search);
    ["utm_source", "utm_medium", "utm_campaign", "utm_content"].forEach((k) => {
      const v = (q.get(k) || "").toLowerCase();
      if (/^[a-z0-9._-]{1,60}$/.test(v)) pvParams[k] = v;
    });
  } catch (e) { /* old browser */ }
  log("pv", pvParams, ref);

  // Activation funnel params: not wired to real data yet (no accounts/plan concept in the app, and
  // the GA4 property id must never leave the browser — see the rule above). track() drops them when empty.
  function funnelParams() {
    return { site_id: document.body.dataset.siteId, plan: document.body.dataset.plan };
  }
  // user properties (register ui_language and connection as user-scoped custom dimensions in GA4)
  send("set", "user_properties", { ui_language: lang, connection: connection });

  // one-shot events the server queued in a cookie: login · oauth_error.denied · demo_start.hero …
  const queued = cookie("sk_ev");
  if (queued) {
    document.cookie = "sk_ev=; Max-Age=0; path=/; SameSite=Lax";
    queued.split(",").forEach((item) => {
      const [ev, arg] = item.split(".");
      if (ev === "login") {
        track("login", { method: "google" });
        // first Google sign-in on this browser = signup_complete (no separate account step in SiteKPI)
        track("signup_complete", Object.assign({ method: "google" }, funnelParams()));
      } else if (ev === "oauth_error") track("oauth_error", { reason: arg || "other" });
      else if (ev === "demo_start") {
        track("demo_start", { location: arg });
        if (arg === "one_click") {
          track("signup_complete", Object.assign({ method: "demo" }, funnelParams()));
          track("ga4_connect_complete", Object.assign({ method: "demo" }, funnelParams()));
        }
      }
    });
  }

  // story_reach: how far down the board people read. Once per chapter per page load, when its top reaches the
  // upper 60% of the screen. step = the chapter's own anchor (SiteKPI's keys, never content): q0 総評 · qch なぜ変わった
  // · qb 誰が · q2 どこで · q3 どこがおかしい · q4 どうする · q5 効いた · qsum まとめ · details 詳しい数字.
  const STORY_STEPS = ["q0", "qch", "qb", "q2", "q3", "q4", "q5", "qsum"];
  function watchStory() {
    if (!("IntersectionObserver" in window)) return;
    const mode = path === "/live" ? (connection === "demo" ? "demo" : "live") : "sample";
    const seen = new Set();
    const io = new IntersectionObserver((entries) => {
      entries.forEach((en) => {
        if (!en.isIntersecting) return;
        const step = en.target.dataset.storyStep;
        io.unobserve(en.target);
        if (seen.has(step)) return;
        seen.add(step);
        track("story_reach", { step: step, mode: mode });
      });
    }, { rootMargin: "0px 0px -40% 0px", threshold: 0 }); // top of the chapter in the upper 60% (tall cards too)
    STORY_STEPS.forEach((id) => {
      const mark = document.getElementById(id);
      // q0 / q2 are empty anchors: watch the card they start
      const el = mark && (mark.classList.contains("story-mark") ? mark.closest("section, .card") || mark.parentElement : mark);
      if (el && !el.dataset.storyStep) { el.dataset.storyStep = id; io.observe(el); }
    });
    const details = document.getElementById("s-l2");
    if (details) { details.dataset.storyStep = "details"; io.observe(details); }
  }

  // board_view: once per page load; first_in_session marks the activation (mode: live · sample; demo is dev only)
  if (isBoard) {
    watchStory();
    const mode = path === "/live" ? (connection === "demo" ? "demo" : "live") : "sample";
    const sel = document.querySelector("form[data-period] select[name=period]");
    let first = "true";
    try { first = sessionStorage.getItem("sk_bv") ? "false" : "true"; sessionStorage.setItem("sk_bv", "1"); } catch (e) { /* private mode */ }
    track("board_view", { mode: mode, period: sel ? sel.value : "28d", first_in_session: first });
    if (first === "true") track("first_board_view", Object.assign({ mode: mode }, funnelParams()));
  }

  function paramsFrom(el) {
    const out = {};
    Object.keys(el.dataset).forEach((k) => {
      if (k.length > 5 && k.startsWith("track")) out[k.charAt(5).toLowerCase() + k.slice(6)] = el.dataset[k];
    });
    return out;
  }

  // /connect → /samples → /pricing 전환 퍼널: 단계 CTA 클릭마다 하나의 이벤트 이름(funnel_step) +
  // step 파라미터만 쌓는다(페이지뷰·개별 이벤트와는 겹치지 않는 별도 스키마). 기존의 더 구체적인 이벤트
  // (oauth_start 등)는 그대로 두고 funnel_step은 추가로만 발생한다. pricing_toggle·upgrade_click 단계는
  // /pricing 페이지가 아직 없어 붙일 CTA가 없다 — 그 페이지가 생기면 같은 data-funnel-step으로 추가한다.
  document.addEventListener("click", (e) => {
    const t = e.target;
    if (!(t instanceof Element)) return;
    const funnelCta = t.closest("[data-funnel-step]");
    if (funnelCta) track("funnel_step", Object.assign({ step: funnelCta.dataset.funnelStep }, funnelParams()));

    const tagged = t.closest("[data-track]");
    if (tagged) { track(tagged.dataset.track, paramsFrom(tagged)); return; }

    const a = t.closest("a[href]");
    const href = a ? a.getAttribute("href") : "";
    if (a && href.startsWith("https://script.google.com/macros/")) {
      track("contact_click", { location: a.closest("footer") ? "footer" : screen });
      return;
    }
    if (a && href === "/connect/google") { track("oauth_start", { location: screen }); return; }
    if (t.closest("[data-feedback-open]")) { track("feedback_open"); return; }
    if (t.closest("[data-memo-toggle]")) { track("memo_toggle"); return; }

    if (isBoard) {
      const help = t.closest(".help-btn[data-help]");
      if (help) { track("explain_open", { metric: help.dataset.help, location: "details" }); return; }
      const pop = t.closest("[data-pop-open]");
      if (pop) {
        const id = pop.dataset.popOpen || "";
        const holder = pop.closest("[data-metric]");
        if (id.startsWith("tile-")) track("explain_open", { metric: holder ? holder.dataset.metric : "", location: "tile" });
        else if (id.startsWith("watch-")) track("explain_open", { metric: holder ? holder.dataset.metric : "", location: "watch" });
        return;
      }
      const edit = t.closest("[data-edit-open], a[href*='edit=1'], [data-edit-step]");
      if (edit) {
        track("flow_edit_start", { location: edit.closest(".notice") ? "notice" : edit.closest(".flow-nudge") || edit.hasAttribute("data-edit-step") ? "nudge" : "flow", mode: path === "/live" ? "live" : "sample" });
        return;
      }
      const ch = t.closest("[data-flow-ch]");
      if (ch && ch.dataset.flowCh !== "all") { track("channel_filter"); return; }
    }

    if (screen === "glossary") {
      const kind = t.closest(".gl-kind[data-kind]");
      if (kind) { track("glossary_filter", { category: kind.dataset.kind || "all" }); return; }
      const sum = t.closest("details.gl-card > summary");
      if (sum && !sum.parentElement.open) { track("glossary_open", { metric: sum.parentElement.dataset.id }); return; }
    }

    if (screen === "samples" && a) {
      const u = new URL(a.href, location.href);
      if (u.pathname === "/samples" && u.searchParams.get("b")) {
        track("sample_view", { behavior: u.searchParams.get("b"), industry: u.searchParams.get("i") || "" });
      } else if (u.pathname === "/connect" || a.classList.contains("sp-btn-primary")) {
        const cur = new URL(location.href).searchParams;
        track("sample_to_board", { behavior: cur.get("b") || "", industry: cur.get("i") || "", cta: u.pathname === "/connect" ? "connect" : "board" });
      }
    }
  }, true);

  document.addEventListener("toggle", (e) => {
    const d = e.target;
    if (d instanceof HTMLDetailsElement && d.open && d.dataset.trackFaq) track("faq_open", { faq_id: d.dataset.trackFaq });
  }, true);

  document.addEventListener("change", (e) => {
    const t = e.target;
    if (t instanceof HTMLSelectElement && t.name === "period" && t.closest("form[data-period]")) track("period_change", { period: t.value });
  }, true);

  document.addEventListener("submit", (e) => {
    const f = e.target;
    if (!(f instanceof HTMLFormElement)) return;
    const action = f.getAttribute("action") || "";
    if (action === "/setup/keep") track("guess_confirm");
    else if (action === "/connect/property") {
      track("property_select");
      track("ga4_connect_complete", Object.assign({ method: "google" }, funnelParams()));
    }
    else if (action === "/connect/disconnect") track("disconnect");
    else if (action === "/setup/industry") {
      const pick = f.querySelector("input[name=industry]:checked");
      track("industry_change", { industry: pick ? pick.value : "", from_guess: document.querySelector(".notice") ? "true" : "false" });
    } else if (f.id === "edit-form") track("flow_save", { change: "flow" });
    else if (f.matches("[data-bench-form]")) {
      const low = f.querySelector("input[name^=low_]");
      track("benchmark_save", { metric: low ? low.name.slice(4) : "" });
    } else if (action === "/settings") {
      const loc = f.querySelector("[name=locale]:checked, select[name=locale]");
      if (loc && loc.value !== lang) track("lang_change", { language: loc.value, location: "settings" });
    }
  }, true);

  // 指標辞典 search: when typing pauses for a second (first 40 characters only)
  const q = document.getElementById("gl-q");
  if (q) {
    let timer = 0;
    q.addEventListener("input", () => {
      clearTimeout(timer);
      timer = setTimeout(() => { const v = q.value.trim(); if (v) track("search", { search_term: v.slice(0, 40) }); }, 1000);
    });
  }
})();
