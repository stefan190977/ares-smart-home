"""Strompreise lesen und Sollwert verschieben."""
from datetime import datetime, timezone

from custom_components.ares_smart_home.engine import strom


def test_nordpool_liste():
    p = strom.stunden_preise({"today": [0.1] * 6 + [0.3] * 12 + [0.2] * 6}, datetime(2026, 12, 21, 10))
    assert len(p) == 24 and p[0] == 0.1 and p[10] == 0.3


def test_objekte_und_viertelstunden():
    heute = datetime(2026, 12, 21, 10, tzinfo=timezone.utc)
    roh = [{"start": f"2026-12-21T{h:02d}:00:00+00:00", "value": h / 100} for h in range(24)]
    p = strom.stunden_preise({"raw_today": roh}, heute)
    assert p[5] == 0.05
    p96 = strom.stunden_preise({"today": [h // 4 for h in range(96)]}, heute)
    assert p96[3] == 3


def test_versatz():
    preise = [float(h) for h in range(24)]
    assert strom.versatz(preise, 1, 0.5, 0.5) == (0.5, "günstig")
    assert strom.versatz(preise, 23, 0.5, 0.5) == (-0.5, "teuer")
    assert strom.versatz(preise, 12, 0.5, 0.5)[0] == 0
    assert strom.versatz([None] * 24, 3, 0.5, 0.5) == (0.0, "")
