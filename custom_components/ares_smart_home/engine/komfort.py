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


def slot_key(frei: bool, stunde: int) -> str:
    a = (stunde // BLOCK_H) * BLOCK_H
    return f"{'frei' if frei else 'werktag'}|{a:02d}:00-{(a + BLOCK_H) % 24:02d}:00"


def lerne(slot: dict, delta: float, tag: str) -> float | None:
    """slot = {"log": {datum: delta}, "offset": x}. Gibt neuen Zuschlag oder None zurück."""
    offset = slot.get("offset", 0.0)
    log = slot.setdefault("log", {})
    log[tag] = round(delta, 2)
    for d in sorted(log)[:-12]:
        log.pop(d, None)
    letzte = [log[d] for d in sorted(log)[-NOETIG:]]
    if len(letzte) < NOETIG:
        return None
    hoeher = all(v > offset + TOL for v in letzte)
    tiefer = all(v < offset - TOL for v in letzte)
    if not (hoeher or tiefer) or max(letzte) - min(letzte) > 1.5:
        return None
    neu = max(-MAX_OFF, min(MAX_OFF, runde(sum(letzte) / len(letzte))))
    if abs(neu - offset) < TOL:
        return None
    return neu
