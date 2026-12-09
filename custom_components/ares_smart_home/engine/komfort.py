"""Komfort-Lernen: merkt sich Handänderungen an der Solltemperatur.

Zeitfenster ("Slot") = Werktag/frei + 2-Stunden-Block.
Pro Tag und Slot zählt nur die letzte Korrektur. Nach NOETIG Tagen mit gleicher
Richtung entsteht ein Vorschlag (Mittelwert, auf 0,5 °C gerundet, max. ±2 °C).
"""
from __future__ import annotations

NOETIG = 3
MAX_OFF = 2.0
TOL = 0.25
BLOCK_H = 2


def runde(x: float, step: float = 0.5) -> float:
    return round(round(x / step) * step, 2)


def slot_key(frei: bool, stunde: int, block_h: int = BLOCK_H) -> str:
    a = (stunde // block_h) * block_h
    return f"{'frei' if frei else 'werktag'}|{a:02d}:00-{(a + block_h) % 24:02d}:00"


def lerne(slot: dict, delta: float, tag: str, noetig: int = NOETIG, max_off: float = MAX_OFF) -> float | None:
    """slot = {"log": {datum: delta}, "offset": x}. Gibt neuen Zuschlag oder None zurück."""
    offset = slot.get("offset", 0.0)
    log = slot.setdefault("log", {})
    log[tag] = round(delta, 2)
    for d in sorted(log)[:-12]:
        log.pop(d, None)
    letzte = [log[d] for d in sorted(log)[-noetig:]]
    if len(letzte) < noetig:
        return None
    hoeher = all(v > offset + TOL for v in letzte)
    tiefer = all(v < offset - TOL for v in letzte)
    if not (hoeher or tiefer) or max(letzte) - min(letzte) > 1.5:
        return None
    neu = max(-max_off, min(max_off, runde(sum(letzte) / len(letzte))))
    if abs(neu - offset) < TOL:
        return None
    return neu
