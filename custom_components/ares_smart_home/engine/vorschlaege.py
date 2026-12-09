"""Vorschläge mit Freigabe: ARES übernimmt Gelerntes erst, wenn der Mensch zustimmt."""
from __future__ import annotations

from dataclasses import dataclass, field


@dataclass
class Vorschlag:
    id: str            # eindeutig, z. B. "licht|person.papa|light.flur"
    quelle: str        # heizung, komfort, holz, licht, zeit, vorheizen
    titel: str
    text: str
    details: list[str] = field(default_factory=list)
    daten: dict = field(default_factory=dict)  # was bei Freigabe übernommen wird
    erstellt: str = ""
    sicherheit: int = 0  # 0–100: wie sicher ARES sich ist

    def as_dict(self) -> dict:
        return self.__dict__.copy()


class Vorschlaege:
    """Offene Vorschläge, Verlauf und abgelehnte Schlüssel (damit nicht ständig neu gefragt wird)."""

    def __init__(self, data: dict | None = None):
        data = data or {}
        self.offen: dict[str, Vorschlag] = {k: Vorschlag(**v) for k, v in data.get("offen", {}).items()}
        self.verlauf: list[dict] = data.get("verlauf", [])
        self.abgelehnt: dict[str, dict] = data.get("abgelehnt", {})

    def as_dict(self) -> dict:
        return {"offen": {k: v.as_dict() for k, v in self.offen.items()},
                "verlauf": self.verlauf[-50:], "abgelehnt": self.abgelehnt}

    def neu(self, v: Vorschlag) -> bool:
        """Vorschlag aufnehmen. False, wenn schon offen oder genau so abgelehnt."""
        if v.id in self.offen and self.offen[v.id].daten == v.daten:
            return False
        if self.abgelehnt.get(v.id) == v.daten:
            return False
        self.offen[v.id] = v
        return True

    def entscheiden(self, vid: str, ok: bool, wann: str) -> Vorschlag | None:
        v = self.offen.pop(vid, None)
        if v is None:
            return None
        if ok:
            self.abgelehnt.pop(vid, None)
        else:
            self.abgelehnt[vid] = v.daten
        self.verlauf.append({"wann": wann, "titel": v.titel, "quelle": v.quelle,
                             "ergebnis": "freigegeben" if ok else "abgelehnt"})
        del self.verlauf[:-50]
        return v

    def ist_abgelehnt(self, vid: str) -> bool:
        return vid in self.abgelehnt
