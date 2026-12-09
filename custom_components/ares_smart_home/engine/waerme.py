"""Wärmeerzeuger ohne Holz: Wärmepumpe, Gas-/Öl-/Pelletkessel – Laufzeit, Starts und Takten.

Reine Logik ohne Home-Assistant-Abhängigkeit, damit sie getestet werden kann.
Takten = zu viele kurze Starts. Das kostet Wirkungsgrad und Lebensdauer.
"""
from __future__ import annotations

from dataclasses import dataclass, field

MIN_LAUF_OK = 10 * 60  # unter 10 Minuten Laufzeit gilt ein Lauf als kurz


@dataclass
class Laufzeit:
    laeuft: bool = False
    seit: float | None = None
    starts: list[float] = field(default_factory=list)          # Startzeitpunkte (letzte 48 h)
    laeufe: list[tuple[float, float]] = field(default_factory=list)  # (start, dauer_s) der letzten 48 h

    def update(self, ts: float, an: bool | None) -> bool:
        """Neuen Zustand verarbeiten. True = gerade gestartet."""
        if an is None:
            return False
        gestartet = False
        if an and not self.laeuft:
            self.laeuft, self.seit, gestartet = True, ts, True
            self.starts.append(ts)
        elif not an and self.laeuft:
            if self.seit is not None:
                self.laeufe.append((self.seit, ts - self.seit))
            self.laeuft, self.seit = False, None
        grenze = ts - 48 * 3600
        self.starts = [x for x in self.starts if x >= grenze]
        self.laeufe = [x for x in self.laeufe if x[0] >= grenze]
        return gestartet

    def starts_seit(self, ts: float, sekunden: int) -> int:
        return sum(1 for x in self.starts if ts - x <= sekunden)

    def laufzeit_seit(self, ts: float, ab: float) -> float:
        """Sekunden Laufzeit seit Zeitpunkt ab (inkl. laufendem Lauf)."""
        s = sum(max(0.0, min(d, st + d - ab)) for st, d in self.laeufe if st + d > ab)
        if self.laeuft and self.seit is not None:
            s += ts - max(self.seit, ab)
        return s

    def mittlere_laufzeit(self, ts: float, sekunden: int = 6 * 3600) -> float | None:
        d = [dauer for st, dauer in self.laeufe if ts - st <= sekunden]
        return sum(d) / len(d) if d else None

    def taktet(self, ts: float, max_starts_h: int) -> bool:
        """Mehr Starts pro Stunde als erlaubt, oder mehrere sehr kurze Läufe in den letzten 2 h."""
        if self.starts_seit(ts, 3600) > max_starts_h:
            return True
        kurz = [d for st, d in self.laeufe if ts - st <= 2 * 3600 and d < MIN_LAUF_OK]
        return len(kurz) >= 3

    def as_dict(self) -> dict:
        return {"laeuft": self.laeuft, "seit": self.seit, "starts": self.starts[-400:],
                "laeufe": [list(x) for x in self.laeufe[-400:]]}

    @classmethod
    def from_dict(cls, d: dict | None) -> "Laufzeit":
        d = d or {}
        return cls(d.get("laeuft", False), d.get("seit"), list(d.get("starts", [])),
                   [tuple(x) for x in d.get("laeufe", [])])


def ist_an(zustand: str | None, leistung_w: float | None, ab_watt: float) -> bool | None:
    """An/aus aus einem Schalter-/Binärzustand oder aus einer Leistung in Watt."""
    if leistung_w is not None:
        return leistung_w >= ab_watt
    if zustand in ("on", "heat", "heating", "true", "running", "an"):
        return True
    if zustand in ("off", "idle", "false", "aus", "standby"):
        return False
    return None
