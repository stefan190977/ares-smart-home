"""Heizen, wenn Strom günstig ist: Strompreise aus Tibber/Nordpool/EPEX/… lesen und den Sollwert leicht verschieben.

Reine Rechenlogik ohne Home Assistant.
"""
from __future__ import annotations

from datetime import datetime
from typing import Any

PREIS_FELDER = ("raw_today", "today", "prices_today", "data", "prices", "forecast", "today_prices")
WERT_FELDER = ("value", "price", "price_per_kwh", "total", "price_ct_per_kwh", "marketprice")
START_FELDER = ("start", "start_time", "startsAt", "hour", "time", "from")


def stunden_preise(attrs: dict[str, Any], heute: datetime) -> list[float | None]:
    """24 Stundenpreise für heute aus den Attributen eines Preis-Sensors (None, wo unbekannt)."""
    out: list[list[float]] = [[] for _ in range(24)]
    for feld in PREIS_FELDER:
        v = attrs.get(feld)
        if not isinstance(v, (list, tuple)) or not v:
            continue
        if all(isinstance(x, (int, float)) or x is None for x in v):
            n = len(v)
            if n in (24, 96, 23, 25, 92, 100):
                pro = max(1, n // 24)
                for i, x in enumerate(v):
                    if x is not None and i // pro < 24:
                        out[i // pro].append(float(x))
                break
            continue
        for x in v:
            if not isinstance(x, dict):
                continue
            wert = next((x[k] for k in WERT_FELDER if isinstance(x.get(k), (int, float))), None)
            start = next((x[k] for k in START_FELDER if x.get(k) is not None), None)
            if wert is None or start is None:
                continue
            try:
                t = start if isinstance(start, datetime) else datetime.fromisoformat(str(start).replace("Z", "+00:00"))
            except ValueError:
                continue
            if t.tzinfo is not None and heute.tzinfo is not None:
                t = t.astimezone(heute.tzinfo)
            if t.date() == heute.date():
                out[t.hour].append(float(wert))
        if any(out):
            break
    return [round(sum(x) / len(x), 4) if x else None for x in out]


def versatz(preise: list[float | None], stunde: int, plus: float, minus: float, anteil: float = 0.25) -> tuple[float, str]:
    """Sollwert-Versatz für diese Stunde: günstigste Stunden +plus, teuerste −minus, sonst 0."""
    bekannt = sorted(p for p in preise if p is not None)
    if len(bekannt) < 6 or not 0 <= stunde < len(preise) or preise[stunde] is None:
        return 0.0, ""
    n = max(1, round(len(bekannt) * anteil))
    jetzt = preise[stunde]
    if bekannt[-1] - bekannt[0] < 0.01:
        return 0.0, ""
    if jetzt <= bekannt[n - 1]:
        return plus, "günstig"
    if jetzt >= bekannt[-n]:
        return -minus, "teuer"
    return 0.0, "normal"
