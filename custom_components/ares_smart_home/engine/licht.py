"""Licht- und Anwesenheits-Lernen.

1. Heimkommen: Welche Lichter schaltet jemand in den ersten Minuten nach dem Heimkommen
   (bei Dunkelheit) von Hand ein? Kommt ein Licht bei MIN_TREFFER der letzten FENSTER
   Heimkünfte vor, entsteht ein Vorschlag: "Wenn <Person> heimkommt und es dunkel ist,
   <Licht> einschalten".
2. Zeitmuster: Welches Licht wird an mehreren Tagen etwa zur gleichen Uhrzeit von Hand
   eingeschaltet? Ab MIN_TAGE Tagen (innerhalb ±TOL_MIN) entsteht ein Vorschlag.
3. Anwesenheit: typische Heimkommzeit je Person (Werktag/frei) als Median.
"""
from __future__ import annotations

import statistics as st

FENSTER = 5          # so viele letzte Heimkünfte werden betrachtet
MIN_TREFFER = 3      # so oft muss ein Licht dabei gewesen sein
MIN_TAGE = 4         # Zeitmuster: an so vielen Tagen
ZEIT_TAGE = 7        # ... innerhalb der letzten so vielen Tage mit Daten
TOL_MIN = 30         # ± Minuten


def ankunft_merken(person_daten: dict, tag: str, lichter: list[str]) -> None:
    """Eine Heimkunft mit den danach eingeschalteten Lichtern speichern (pro Tag nur die erste)."""
    log = person_daten.setdefault("ankuenfte", [])
    if log and log[-1]["tag"] == tag:
        # gleiche Heimkunft ergänzen (Lichter kommen nacheinander)
        for li in lichter:
            if li not in log[-1]["lichter"]:
                log[-1]["lichter"].append(li)
        return
    log.append({"tag": tag, "lichter": list(lichter)})
    del log[:-20]


def ankunft_vorschlaege(person_daten: dict, abgelehnt: set[str] | None = None,
                        fenster: int = FENSTER, min_treffer: int = MIN_TREFFER) -> list[tuple[str, int]]:
    """Lichter, die bei genug der letzten Heimkünfte dabei waren: [(licht, treffer)]."""
    abgelehnt = abgelehnt or set()
    letzte = person_daten.get("ankuenfte", [])[-fenster:]
    if len(letzte) < min_treffer:
        return []
    zaehl: dict[str, int] = {}
    for a in letzte:
        for li in set(a["lichter"]):
            zaehl[li] = zaehl.get(li, 0) + 1
    return sorted(((li, n) for li, n in zaehl.items() if n >= min_treffer and li not in abgelehnt),
                  key=lambda x: -x[1])


def erstes_licht(person_daten: dict) -> str | None:
    """Welches Licht wird nach dem Heimkommen meistens zuerst eingeschaltet?"""
    erste = [a["lichter"][0] for a in person_daten.get("ankuenfte", [])[-FENSTER:] if a["lichter"]]
    if not erste:
        return None
    return max(set(erste), key=erste.count)


def zeit_merken(licht_daten: dict, tag: str, minute: int, frei: bool) -> None:
    """Manuelles Einschalten merken (pro Tag und Tagesart nur das erste)."""
    log = licht_daten.setdefault("frei" if frei else "werktag", {})
    if tag not in log:
        log[tag] = minute
    for d in sorted(log)[:-14]:
        log.pop(d, None)


def zeit_muster(licht_daten: dict, frei: bool, min_tage: int = MIN_TAGE, tol_min: int = TOL_MIN) -> int | None:
    """Typische Einschaltminute, wenn an genug Tagen ähnlich. Sonst None."""
    log = licht_daten.get("frei" if frei else "werktag", {})
    werte = [log[d] for d in sorted(log)[-max(ZEIT_TAGE, min_tage + 3):]]
    if len(werte) < min_tage:
        return None
    med = st.median(werte)
    nah = [w for w in werte if abs(w - med) <= tol_min]
    if len(nah) < min_tage:
        return None
    return int(round(st.median(nah) / 5) * 5)


def heimkomm_zeit(person_daten: dict, frei: bool) -> int | None:
    """Typische Heimkommzeit (Minute des Tages) als Median der letzten Wochen."""
    werte = person_daten.get("zeiten_frei" if frei else "zeiten_werktag", [])[-10:]
    if len(werte) < 3:
        return None
    return int(round(st.median(werte) / 5) * 5)


def heimkomm_merken(person_daten: dict, minute: int, frei: bool) -> None:
    key = "zeiten_frei" if frei else "zeiten_werktag"
    person_daten.setdefault(key, []).append(minute)
    del person_daten[key][:-20]


def hhmm(minute: int | None) -> str:
    if minute is None:
        return "–"
    return f"{minute // 60:02d}:{minute % 60:02d}"
