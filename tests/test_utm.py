"""UTM tags on links SiteKPI posts outside the site (scripts/utm.py, docs/marketing/UTM.md)."""

from __future__ import annotations

import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent.parent / "scripts"))

from utm import with_utm  # noqa: E402

X = dict(source="x", medium="social", campaign="x_post")


def test_tags_sitekpi_links_and_keeps_query_and_fragment():
    assert with_utm("https://sitekpi.net/glossary", content="glossary-signup-cvr", **X) == (
        "https://sitekpi.net/glossary?utm_source=x&utm_medium=social&utm_campaign=x_post&utm_content=glossary-signup-cvr")
    assert with_utm("https://sitekpi.net/ec?lang=en#q3", **X) == (
        "https://sitekpi.net/ec?lang=en&utm_source=x&utm_medium=social&utm_campaign=x_post#q3")
    assert with_utm("https://www.sitekpi.net", **X).endswith("?utm_source=x&utm_medium=social&utm_campaign=x_post")


def test_leaves_other_sites_and_already_tagged_links():
    assert with_utm("https://example.com/a", **X) == "https://example.com/a"
    tagged = "https://sitekpi.net/?utm_source=google&utm_medium=cpc&utm_campaign=ga4_intent_14d"
    assert with_utm(tagged, **X) == tagged
