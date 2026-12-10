"""UTM tags for links SiteKPI posts outside the site (docs/marketing/UTM.md).

Only links to SiteKPI itself are tagged; another site's link and a link that already has utm_* are left as
they are. The fragment (#…) stays at the end. Standard library only (used by scripts/post_to_x.py).
"""

from __future__ import annotations

from urllib.parse import parse_qsl, urlencode, urlsplit, urlunsplit

SITE_HOSTS = frozenset({"sitekpi.net", "www.sitekpi.net"})


def with_utm(url: str, *, source: str, medium: str, campaign: str, content: str = "") -> str:
    parts = urlsplit(url)
    if parts.hostname not in SITE_HOSTS:
        return url
    query = parse_qsl(parts.query, keep_blank_values=True)
    if any(k.startswith("utm_") for k, _ in query):
        return url
    tags = [("utm_source", source), ("utm_medium", medium), ("utm_campaign", campaign)]
    if content:
        tags.append(("utm_content", content))
    return urlunsplit(parts._replace(query=urlencode(query + tags)))
