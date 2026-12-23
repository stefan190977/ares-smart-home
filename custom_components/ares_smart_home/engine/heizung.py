"""Heizungs-Lernen: wie schnell wird ein Raum warm, wie schnell kühlt er aus.

Reine Logik ohne Home-Assistant-Abhängigkeit, damit sie getestet werden kann.
Modell je Raum:
    Temperaturänderung (K/h) = gain * (Vorlauf - Raum) * Ventil - loss * (Raum - Außen)
Ohne Vorlauffühler wird eine feste Heizwassertemperatur angenommen.
"""
from __future__ import annotations

from dataclasses import dataclass, field

DEF_GAIN = 0.010   # K/h je Kelvin (Vorlauf - Raum) bei voll offenem Ventil
DEF_LOSS = 0.030   # K/h je Kelvin (Raum - Außen)
DEF_VORLAUF = 55.0  # angenommene Heizwassertemperatur ohne Fühler
ALPHA = 0.05       # Lerngeschwindigkeit (gleitender Mittelwert)


@dataclass
class RaumWissen:
    gain: float = DEF_GAIN
    loss: float = DEF_LOSS
    n_gain: int = 0
    n_loss: int = 0

    @property
    def lernschritte(self) -> int:
        return self.n_gain + self.n_loss

    def as_dict(self) -> dict:
        return {"gain": self.gain, "loss": self.loss, "n_gain": self.n_gain, "n_loss": self.n_loss}

    @classmethod
    def from_dict(cls, d: dict | None) -> "RaumWissen":
        d = d or {}
        return cls(d.get("gain", DEF_GAIN), d.get("loss", DEF_LOSS), d.get("n_gain", 0), d.get("n_loss", 0))


@dataclass
class Trend:
    """Lineare Regression der Raumtemperatur über die letzten 90 Minuten (K/h)."""

    punkte: list[tuple[float, float]] = field(default_factory=list)

    def add(self, ts: float, wert: float | None) -> None:
        if wert is None:
            return
        p = self.punkte
        if not p or p[-1][1] != wert or ts - p[-1][0] > 600:
            p.append((ts, wert))
        while p and ts - p[0][0] > 3 * 3600:
            p.pop(0)

    def k_pro_h(self, now: float) -> float | None:
        pts = [p for p in self.punkte if now - p[0] <= 90 * 60]
        if len(pts) < 2 or pts[-1][0] - pts[0][0] < 20 * 60:
            return None
        mx = sum(p[0] for p in pts) / len(pts)
        my = sum(p[1] for p in pts) / len(pts)
        sxx = sum((p[0] - mx) ** 2 for p in pts)
        if sxx <= 0:
            return None
        b = sum((p[0] - mx) * (p[1] - my) for p in pts) / sxx
        return round(b * 3600, 2)


def lerne(w: RaumWissen, ventil_pct: float | None, trend: float | None, vorlauf: float | None,
          ist: float | None, aussen: float | None) -> bool:
    """Ein Lernschritt. Gibt True zurück, wenn etwas gelernt wurde."""
    if trend is None or ist is None or aussen is None or ventil_pct is None:
        return False
    v = vorlauf if vorlauf is not None else DEF_VORLAUF
    if ventil_pct >= 60 and v - ist > 10:
        g = (trend + w.loss * (ist - aussen)) / ((v - ist) * ventil_pct / 100.0)
        if 0.0005 < g < 0.08:
            w.gain = round((1 - ALPHA) * w.gain + ALPHA * g, 5)
            w.n_gain += 1
            return True
    elif ventil_pct == 0 and ist - aussen > 5 and trend < 0:
        loss = -trend / (ist - aussen)
        # Ausreißer: kühlt es viel schneller ab als sonst, war fast sicher ein Fenster/eine Tür offen
        if w.n_loss >= 20 and loss > 3 * w.loss:
            return False
        if 0.001 < loss < 0.2:
            w.loss = round((1 - ALPHA) * w.loss + ALPHA * loss, 5)
            w.n_loss += 1
            return True
    return False


def minuten_bis_warm(w: RaumWissen, soll: float | None, ist: float | None, vorlauf: float | None,
                     aussen: float | None, ventil: float = 100) -> int | None:
    """Wie lange, bis der Raum warm ist. 0 = schon warm, None = schafft es nicht."""
    if soll is None or ist is None or aussen is None:
        return None
    if ist >= soll:
        return 0
    v = vorlauf if vorlauf is not None else DEF_VORLAUF
    rate = w.gain * (v - ist) * ventil / 100 - w.loss * (ist - aussen)
    if rate <= 0.02:
        return None
    return int(round((soll - ist) / rate * 60))


def minuten_bis_kalt(w: RaumWissen, grenze: float | None, ist: float | None, aussen: float | None) -> int | None:
    """Wie lange (ohne Heizen), bis der Raum unter die Grenze fällt."""
    if grenze is None or ist is None or aussen is None:
        return None
    if ist <= grenze:
        return 0
    rate = w.loss * (ist - aussen)
    if rate <= 0.01:
        return None
    return int(round((ist - grenze) / rate * 60))
