"""Heiztabelle von ARES: mehrere Wochenprogramme je Raum, bis zu 8 Heizzeiten pro Tag.

Reine Logik ohne Home Assistant.

Aufbau eines Plans::

    {
      "aktiv": "auto",                 # "auto" = nach Regel umschalten, sonst id eines Programms
      "programme": [
        {"id": "p1", "name": "Schule", "wann": "werktags", "uebrig": 17.0,
         "tage": {"0": [{"von": "06:00", "bis": "07:00", "t": 19.0}], "1": "=", ..., "6": [...]}},
        ...
      ]
    }

Tage: 0 = Montag … 6 = Sonntag. "=" heißt „wie am Vortag“.
wann: "immer", "werktags" (Mo–Fr, kein Feiertag, keine Ferien), "frei" (Wochenende, Feiertag
oder Ferien), "ferien", "urlaub" (alle weg / Ich-bin-weg), "manuell" (nur von Hand wählbar).
"""
from __future__ import annotations

from datetime import datetime, timedelta

MAX_ZEITEN = 13  # wie die CCU
MAX_PROGRAMME = 8
WANN = ("immer", "werktags", "frei", "ferien", "urlaub", "manuell")
# Vorrang beim automatischen Umschalten (das Speziellste gewinnt)
REIHENFOLGE = ("urlaub", "ferien", "werktags", "frei", "immer")


def _min(hhmm: str) -> int:
    h, m = str(hhmm).split(":")[:2]
    return max(0, min(24 * 60, int(h) * 60 + int(m)))


def standard_plan(soll: float = 20.0, sparen: float = 17.0) -> dict:
    """Ein einfacher Startplan: jeden Tag 06:00–22:00 warm."""
    tag = [{"von": "06:00", "bis": "22:00", "t": soll}]
    return {"aktiv": "auto", "programme": [
        {"id": "p1", "name": "Normal", "wann": "immer", "uebrig": sparen,
         "tage": {"0": tag, "1": "=", "2": "=", "3": "=", "4": "=", "5": "=", "6": "="}}]}


def pruefe(plan: dict) -> dict:
    """Plan bereinigen: Grenzen einhalten, Zeiten sortieren, Unsinn entfernen. Wirft ValueError bei Fehlern."""
    if not isinstance(plan, dict):
        raise ValueError("Plan muss ein Objekt sein")
    progs = plan.get("programme") or []
    if not progs:
        raise ValueError("Mindestens ein Wochenprogramm nötig")
    if len(progs) > MAX_PROGRAMME:
        raise ValueError(f"Höchstens {MAX_PROGRAMME} Wochenprogramme")
    out = []
    ids = set()
    for i, p in enumerate(progs):
        pid = str(p.get("id") or f"p{i + 1}")
        if pid in ids:
            pid = f"{pid}_{i + 1}"
        ids.add(pid)
        wann = p.get("wann", "immer")
        if wann not in WANN:
            raise ValueError(f"Unbekannte Regel: {wann}")
        tage = {}
        for d in range(7):
            v = (p.get("tage") or {}).get(str(d), "=" if d else [])
            if v == "=":
                tage[str(d)] = "=" if d else []
                continue
            zeiten = []
            for z in v or []:
                a, b = _min(z["von"]), _min(z["bis"])
                if b <= a:
                    continue
                t = float(z["t"])
                if not 5 <= t <= 30:
                    raise ValueError("Temperatur muss zwischen 5 und 30 °C liegen")
                zeiten.append({"von": f"{a // 60:02d}:{a % 60:02d}", "bis": f"{b // 60:02d}:{b % 60:02d}" if b < 1440 else "24:00", "t": round(t * 2) / 2})
            zeiten.sort(key=lambda z: _min(z["von"]))
            if len(zeiten) > MAX_ZEITEN:
                raise ValueError(f"Höchstens {MAX_ZEITEN} Heizzeiten pro Tag")
            tage[str(d)] = zeiten
        uebrig = float(p.get("uebrig", 17.0))
        out.append({"id": pid, "name": str(p.get("name") or f"Programm {i + 1}")[:30], "wann": wann,
                    "uebrig": max(5.0, min(30.0, round(uebrig * 2) / 2)), "tage": tage})
    aktiv = plan.get("aktiv", "auto")
    if aktiv != "auto" and aktiv not in ids:
        aktiv = "auto"
    return {"aktiv": aktiv, "programme": out}


def tag_zeiten(prog: dict, wochentag: int) -> list[dict]:
    """Heizzeiten eines Tages; „wie am Vortag“ wird aufgelöst."""
    for _ in range(7):
        v = prog["tage"].get(str(wochentag), [])
        if v != "=":
            return v
        wochentag = (wochentag - 1) % 7
    return []


def aktives_programm(plan: dict, werktag: bool, ferien: bool = False, urlaub: bool = False) -> dict:
    progs = plan["programme"]
    if plan.get("aktiv", "auto") != "auto":
        p = next((x for x in progs if x["id"] == plan["aktiv"]), None)
        if p:
            return p
    passt = {
        "urlaub": urlaub,
        "ferien": ferien and not urlaub,
        "werktags": werktag and not ferien and not urlaub,
        "frei": (not werktag or ferien) and not urlaub,
        "immer": True,
    }
    for regel in REIHENFOLGE:
        if passt[regel]:
            p = next((x for x in progs if x["wann"] == regel), None)
            if p:
                return p
    return next((x for x in progs if x["wann"] != "manuell"), progs[0])


def soll_jetzt(plan: dict, jetzt: datetime, werktag: bool, ferien: bool = False, urlaub: bool = False) -> dict:
    """Was gilt gerade? Rückgabe: t, programm, heizzeit (True/False), bis (HH:MM oder None)."""
    p = aktives_programm(plan, werktag, ferien, urlaub)
    m = jetzt.hour * 60 + jetzt.minute
    for z in tag_zeiten(p, jetzt.weekday()):
        if _min(z["von"]) <= m < _min(z["bis"]):
            return {"t": z["t"], "programm": p["name"], "programm_id": p["id"], "heizzeit": True, "bis": z["bis"]}
    naechste = next((z for z in tag_zeiten(p, jetzt.weekday()) if _min(z["von"]) > m), None)
    return {"t": p["uebrig"], "programm": p["name"], "programm_id": p["id"], "heizzeit": False,
            "bis": naechste["von"] if naechste else None}


def naechste_heizzeit(plan: dict, jetzt: datetime, werktag_von, ferien: bool = False, urlaub: bool = False,
                      tage: int = 2) -> tuple[datetime, float] | None:
    """Wann beginnt die nächste Heizzeit (für „früher starten“)? werktag_von(datum) -> bool."""
    for d in range(tage + 1):
        tag = (jetzt + timedelta(days=d)).date()
        p = aktives_programm(plan, werktag_von(tag), ferien, urlaub)
        for z in tag_zeiten(p, tag.weekday()):
            start = datetime.combine(tag, datetime.min.time(), tzinfo=jetzt.tzinfo) + timedelta(minutes=_min(z["von"]))
            if start > jetzt:
                return start, z["t"]
    return None
