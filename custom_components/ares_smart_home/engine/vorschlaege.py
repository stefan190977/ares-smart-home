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
    warten_bis: str = ""  # „Abwarten“: ISO-Datum, bis dahin fragt ARES nicht erneut

    def as_dict(self) -> dict:
        return self.__dict__.copy()


class Vorschlaege:
    """Offene Vorschläge, Verlauf und abgelehnte Schlüssel (damit nicht ständig neu gefragt wird)."""

    def __init__(self, data: dict | None = None):
        data = data or {}
        self.offen: dict[str, Vorschlag] = {k: Vorschlag(**v) for k, v in data.get("offen", {}).items()}
        self.verlauf: list[dict] = data.get("verlauf", [])
        self.abgelehnt: dict[str, dict] = data.get("abgelehnt", {})
        # ganzer Vorschlag zu jedem abgelehnten – damit „Doch übernehmen“ geht
        self.abgelehnt_info: dict[str, dict] = data.get("abgelehnt_info", {})

    def as_dict(self) -> dict:
        return {"offen": {k: v.as_dict() for k, v in self.offen.items()},
                "verlauf": self.verlauf[-50:], "abgelehnt": self.abgelehnt, "abgelehnt_info": self.abgelehnt_info}

    def neu(self, v: Vorschlag) -> bool:
        """Vorschlag aufnehmen. False, wenn schon offen oder genau so abgelehnt."""
        if v.id in self.offen and self.offen[v.id].daten == v.daten:
            return False
        if self.abgelehnt.get(v.id) == v.daten:
            return False
        self.offen[v.id] = v
        return True

    def aktuell(self, jetzt: str) -> list[Vorschlag]:
        """Offene Vorschläge ohne die, bei denen gerade abgewartet wird (``jetzt`` als ISO-Zeit)."""
        return [v for v in self.offen.values() if not v.warten_bis or v.warten_bis <= jetzt]

    def abwarten(self, vid: str, bis: str) -> bool:
        """Vorschlag zurückstellen: bleibt offen, ARES beobachtet weiter und fragt ab ``bis`` wieder.
        Kommt vorher ein neuer Vorschlag mit anderen Werten, ersetzt er diesen (dann ist ARES sich sicherer)."""
        v = self.offen.get(vid)
        if v is None:
            return False
        v.warten_bis = bis
        return True

    def entscheiden(self, vid: str, ok: bool, wann: str, vorher=None) -> Vorschlag | None:
        v = self.offen.pop(vid, None)
        if v is None:
            return None
        self.eintragen(v, ok, wann, vorher)
        return v

    def eintragen(self, v: Vorschlag, ok: bool, wann: str, vorher=None) -> None:
        if ok:
            self.abgelehnt.pop(v.id, None)
            self.abgelehnt_info.pop(v.id, None)
        else:
            self.abgelehnt[v.id] = v.daten
            self.abgelehnt_info[v.id] = {**v.as_dict(), "abgelehnt_am": wann}
        self.verlauf.append({"wann": wann, "titel": v.titel, "quelle": v.quelle, "id": v.id, "text": v.text,
                             "raum": v.daten.get("raum"), "ergebnis": "freigegeben" if ok else "abgelehnt",
                             "vorschlag": v.as_dict() if ok else None, "vorher": vorher if ok else None})
        del self.verlauf[:-50]
        # alte Abgelehnte begrenzen
        for k in list(self.abgelehnt_info)[:-40]:
            self.abgelehnt_info.pop(k, None)

    def letzte_uebernahme(self, vid: str) -> dict | None:
        for e in reversed(self.verlauf):
            if e.get("id") == vid and e.get("ergebnis") == "freigegeben" and not e.get("rueckgaengig"):
                return e
        return None

    def ist_abgelehnt(self, vid: str) -> bool:
        return vid in self.abgelehnt
