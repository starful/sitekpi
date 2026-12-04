// 3-step onboarding checklist (연결 → 선택 → 보드 확인): after each step completes the
// server re-renders this page with the next step marked is-current (or, once all 3 are
// done, with no current step left) — so on every load we move the user there for them.
(function () {
  "use strict";
  var list = document.querySelector("[data-onb-progress]");
  if (!list) return;
  var current = Number(list.getAttribute("data-onb-current")) || 0;
  var target = current ? document.getElementById("cx-step-" + current) : list;
  if (!target) return;
  window.requestAnimationFrame(function () {
    target.scrollIntoView({ behavior: "smooth", block: "start" });
    target.focus({ preventScroll: true });
  });
})();
