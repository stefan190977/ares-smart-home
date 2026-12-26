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
    empfehlung: str = ""  # was ARES selbst raten würde: annehmen | beobachten | nein
    empfehlung_grund: str = ""
    vergleich: dict = field(default_factory=dict)  # für die Anzeige „bisher → gelernt“ (Stunden je Grad)

    def as_dict(self) -> dict:
        return self.__dict__.copy()


class Vorschlaege:
    """Offene Vorschläge, Verlauf und abgelehnte Schlüssel (damit nicht ständig neu gefragt wird)."""

    def __init__(self, data: dict | None = None):
        data = data or {}
        felder = set(Vorschlag.__dataclass_fields__)
        self.offen: dict[str, Vorschlag] = {k: Vorschlag(**{a: b for a, b in v.items() if a in felder})
                                            for k, v in data.get("offen", {}).items()}
        self.verlauf: list[dict] = data.get("verlauf", [])
        self.abgelehnt: dict[str, dict] = data.get("abgelehnt", {})
        # ganzer Vorschlag zu jedem abgelehnten – damit „Doch übernehmen“ geht
        self.abgelehnt_info: dict[str, dict] = data.get("abgelehnt_info", {})
        # wann zuletzt über einen Vorschlag entschieden wurde (Unix-Zeit) – für die Pause bis zur nächsten Frage
        self.entschieden: dict[str, float] = data.get("entschieden", {})

    def as_dict(self) -> dict:
        return {"offen": {k: v.as_dict() for k, v in self.offen.items()},
                "verlauf": self.verlauf[-50:], "abgelehnt": self.abgelehnt, "abgelehnt_info": self.abgelehnt_info,
                "entschieden": self.entschieden}

    def neu(self, v: Vorschlag, jetzt: float | None = None, pause_s: float = 0) -> bool:
        """Vorschlag aufnehmen. False, wenn schon offen oder genau so abgelehnt.

        Mit ``pause_s``: nach einer Entscheidung fragt ARES so lange nicht erneut, und ein schon offener
        Vorschlag wird nur still aktualisiert (keine neue Meldung, „Abwarten“ bleibt bestehen)."""
        if v.id in self.offen and self.offen[v.id].daten == v.daten:
            return False
        if self.abgelehnt.get(v.id) == v.daten:
            return False
        if pause_s and jetzt is not None:
            alt = self.offen.get(v.id)
            if alt is not None:
                v.erstellt, v.warten_bis = alt.erstellt, alt.warten_bis
                self.offen[v.id] = v
                return False
            if v.id in self.entschieden and jetzt - self.entschieden[v.id] < pause_s:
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

    def entscheiden(self, vid: str, ok: bool, wann: str, vorher=None, jetzt: float | None = None) -> Vorschlag | None:
        v = self.offen.pop(vid, None)
        if v is None:
            return None
        self.eintragen(v, ok, wann, vorher, jetzt)
        return v

    def eintragen(self, v: Vorschlag, ok: bool, wann: str, vorher=None, jetzt: float | None = None) -> None:
        if jetzt is not None:
            self.entschieden[v.id] = jetzt
            for k in list(self.entschieden)[:-200]:
                self.entschieden.pop(k, None)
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


def empfehlung_heizung(lernschritte: int, gain: float, loss: float, en: bool = False,
                       lueften_7: int = 0, sauber: int = 0, hat_kontakt: bool = True) -> tuple[str, str]:
    """ARES' eigene Empfehlung zu gelerntem Heizverhalten: annehmen, weiter beobachten oder nein.

    lueften_7: wie oft in den letzten 7 Tagen ein Fenster offen war bzw. gelüftet wurde (ARES weiß das selbst)
    sauber: Messungen, die ohne Fenster/Lüften gelernt wurden
    """
    if not (0 < gain < 0.08 and 0 < loss < 0.08):
        return "nein", ("The numbers look implausible – probably a sensor problem." if en else
                        "Die Zahlen sehen unplausibel aus – vermutlich ein Fühlerproblem.")
    if loss > 0.035:
        rest = max(0, 150 - sauber)
        if sauber >= 150:
            return "annehmen", (f"The room cools down fast even with windows closed ({sauber} clean measurements) – that's how this room is." if en else
                                f"Der Raum kühlt auch bei geschlossenem Fenster schnell ab ({sauber} saubere Messungen) – das ist bei diesem Raum so, z. B. Außenwand oder wenig Dämmung.")
        if lueften_7:
            return "beobachten", (f"A window was open {lueften_7}× in the last 7 days. ARES now leaves those times out – about {rest} more clean measurements and the values are reliable." if en else
                                  f"Hier war in den letzten 7 Tagen {lueften_7}× ein Fenster offen. ARES rechnet diese Zeiten jetzt heraus – noch etwa {rest} saubere Messungen, dann stimmen die Werte.")
        if not hat_kontakt:
            return "beobachten", (f"The room cools down fast. It has no window contact, so ARES detects airing by sudden temperature drops – about {rest} more measurements to be sure." if en else
                                  f"Der Raum kühlt schnell ab. Er hat keinen Fensterkontakt, deshalb erkennt ARES Lüften am plötzlichen Temperatursturz – noch etwa {rest} Messungen, dann ist es sicher.")
        return "beobachten", (f"The room cools down fast although no window was open. ARES checks about {rest} more measurements whether that stays so." if en else
                              f"Der Raum kühlt schnell ab, obwohl kein Fenster offen war. ARES prüft noch etwa {rest} Messungen, ob das so bleibt.")
    if lernschritte < 300:
        return "beobachten", (f"Only {lernschritte} measurements so far – a few more days make it more accurate." if en else
                              f"Erst {lernschritte} Messungen – ein paar Tage mehr machen es genauer.")
    return "annehmen", (f"Enough measurements ({lernschritte}) and the values fit a normal room." if en else
                        f"Genug Messungen ({lernschritte}) und die Werte passen zu einem normalen Raum.")


def empfehlung_allgemein(sicherheit: int, en: bool = False) -> tuple[str, str]:
    if sicherheit >= 80:
        return "annehmen", (f"ARES is {sicherheit} % sure." if en else f"ARES ist sich zu {sicherheit} % sicher.")
    return "beobachten", (f"ARES is only {sicherheit} % sure so far." if en else f"ARES ist sich erst zu {sicherheit} % sicher.")
