"""Energiefluss: wer versorgt das Haus gerade, wie lange reicht der Akku, was wurde heute gespart.

Reine Rechenlogik ohne Home Assistant, damit sie sich leicht testen lässt.
"""
from __future__ import annotations

from typing import Any

TEXTE = {
    "sonne_netz": ("Sonne {wr} + Netz {netz} versorgen das Haus", "Solar {wr} + grid {netz} power the house"),
    "akku_netz": ("Akku {wr} + Netz {netz} versorgen das Haus", "Battery {wr} + grid {netz} power the house"),
    "sonne_laedt": ("Sonne lädt die Akkus", "Solar is charging the batteries"),
    "sonne_laedt_haus": ("Sonne lädt die Akkus und versorgt das Haus", "Solar charges the batteries and powers the house"),
    "sonne_akku": ("Sonne und Akkus versorgen das Haus", "Solar and batteries power the house"),
    "akku": ("Akkus versorgen das Haus", "Batteries power the house"),
    "sonne": ("Sonne geht direkt ins Haus", "Solar goes straight into the house"),
    "sonne_voll": ("Sonne geht direkt ins Haus · Akkus voll", "Solar goes straight into the house · batteries full"),
    "netz": ("Haus läuft über das Netz", "House runs on the grid"),
    "ruhig": ("Alles ruhig", "All quiet"),
}


def watt(w: float) -> str:
    w = abs(w)
    if w < 999.5:
        return f"{round(w)} W"
    return f"{w / 1000:.1f} kW".replace(".", ",")


def dauer(minuten: int, en: bool = False) -> str:
    h, m = divmod(max(0, int(minuten)), 60)
    m = int(round(m / 10) * 10)
    if m == 60:
        h, m = h + 1, 0
    if h and m:
        return f"{h} h {m} min"
    return f"{h} h" if h else f"{m} min"


def berechne(w: dict[str, Any], en: bool = False) -> dict[str, Any]:
    """w: sonne, laden, entladen, wr, netz (W) · soc (Liste %) · kapazitaet (kWh) · min_soc (%) ·
    max_watt · wr_heute, einspeisung_heute (kWh) · preis (€/kWh) · netz_ab (W)."""
    sonne, laden, entladen = w.get("sonne", 0.0), w.get("laden", 0.0), w.get("entladen", 0.0)
    wr, netz = w.get("wr", 0.0), w.get("netz", 0.0)
    socs = [s for s in w.get("soc", []) if s is not None]
    kap, min_soc = w.get("kapazitaet", 0.0), w.get("min_soc", 10.0)
    max_watt = w.get("max_watt", 800.0) or 800.0

    haus = max(0.0, netz + wr)
    soc = round(sum(socs) / len(socs)) if socs else None
    nutzbar = sum(max(0.0, s - min_soc) / 100 * kap / len(socs) for s in socs) if socs and kap else 0.0
    last = min(max(haus, entladen, 150.0), max_watt)
    reichweite = round(nutzbar * 60000 / last) if nutzbar > 0.05 else 0

    eigen = max(0.0, w.get("wr_heute", 0.0) - w.get("einspeisung_heute", 0.0))
    ersparnis = round(eigen * w.get("preis", 0.32), 2)

    bezug = netz >= w.get("netz_ab", 40.0)
    if bezug and wr > 5:
        key = "akku_netz" if entladen > 5 and entladen >= sonne else "sonne_netz"
    elif sonne > 5 and laden > 5:
        key = "sonne_laedt_haus" if wr > 5 else "sonne_laedt"
    elif entladen > 5:
        key = "sonne_akku" if sonne > 5 else "akku"
    elif sonne > 5 and wr > 5:
        key = "sonne_voll" if soc is not None and soc >= 98 else "sonne"
    elif bezug:
        key = "netz"
    else:
        key = "ruhig"
    text = TEXTE[key][1 if en else 0].format(wr=watt(wr), netz=watt(netz))

    return {
        "status": key,
        "text": text,
        "sonne_w": round(sonne),
        "laden_w": round(laden),
        "entladen_w": round(entladen),
        "wechselrichter_w": round(wr),
        "netz_w": round(netz),
        "netzbezug": bezug,
        "haus_w": round(haus),
        "eigenstrom_prozent": round(min(1.0, wr / haus) * 100) if haus > 0 else 100,
        "akku_soc": soc,
        "akku_nutzbar_kwh": round(nutzbar, 2),
        "akku_reichweite_min": reichweite,
        "akku_reichweite_text": dauer(reichweite, en) if nutzbar > 0.05 else ("empty" if en else "leer"),
        "akku_reichweite_bei_w": round(last),
        "eigenstrom_heute_kwh": round(eigen, 2),
        "ersparnis_heute": ersparnis,
    }
