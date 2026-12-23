"""Raumregelung von ARES – reine Logik ohne Home Assistant, damit sie getestet werden kann.

Grundsatz: Wer 19 °C einstellt, bekommt 19 °C. ARES schaltet das Ventil auf/zu
mit kleinem Schaltabstand und schaut dabei voraus, damit der Raum nicht überheizt.
Die Wärmequelle (Holz + Puffer, Wärmepumpe, Gas/Öl oder keine Angabe) wird nur
berücksichtigt, wenn es dafür Fühler gibt.
"""
from __future__ import annotations

from statistics import mean

DEF_LAG_H = 0.5  # Trägheit Heizkörper -> Raumfühler (Stunden)

REG_DEFAULTS = {
    "fremd_auf_min": 60,        # CCU/anderes System macht auf → so lange nicht zudrehen
    "fremd_uebernehmen": True,  # von außen verstellt → gilt bis zur nächsten Schaltzeit
    "hysterese": 0.3,          # K Schaltabstand
    "fenster_verzoegerung": 60,  # s nach dem Schließen noch Pause
    "boost_minuten": 15,
    "vorlauf_voll": 55.0,      # °C: so warm muss es in der Puffermitte/im Vorlauf sein für „voll“
    "vorlauf_schwach": 45.0,   # °C: darunter ist der Holzkessel/Puffer „schwach“
    "vorlauf_kalt": 32.0,      # °C: darunter „kalt“
    "ventil_max_schwach": 40,  # % für Räume ohne Vorrang, wenn schwach
    "ventil_max_kalt": 30,     # % wenn kalt (Vorrang +20)
    "minus_schwach": 1.0,      # K weniger für Räume ohne Vorrang, wenn schwach
    "schutz_ab": 85.0,         # °C Kessel: ab hier Überhitzungsschutz, alle Ventile auf (aus 5 K darunter)
    "min_abstand": 4,          # min zwischen Funkbefehlen (außer auf/zu)
}

MISCHUNGEN = ("mittel", "min", "max")


def mische(werte: list[float | None], art: str = "mittel") -> float | None:
    """Mehrere Raumfühler zu einem Wert zusammenfassen. Ausgefallene Fühler zählen nicht.

    „raum“ und „zusatz“ wählen die Fühler schon vorher aus (siehe ``fuehler_auswahl``) und
    rechnen danach wie „mittel“."""
    w = [x for x in werte if x is not None]
    if not w:
        return None
    if art == "min":
        return min(w)
    if art == "max":
        return max(w)
    return round(mean(w), 2)


def fuehler_auswahl(raum: list[float | None], zusatz: list[float | None], art: str) -> list[float | None]:
    """Welche Fühler zählen: „raum“ nur der Raumfühler, „zusatz“ nur die weiteren Fühler
    (z. B. der Fühler am Thermostat), sonst alle. Melden die gewählten nichts, nimmt ARES die anderen."""
    if art == "raum" and any(x is not None for x in raum):
        return raum
    if art == "zusatz" and any(x is not None for x in zusatz):
        return zusatz
    return [*raum, *zusatz]


def waermequelle(art: str, opt: dict, kessel=None, vorlauf=None, puffer_oben=None, puffer_mitte=None) -> str:
    """Zustand der Wärmequelle: voll / normal / schwach / kalt / unbekannt.

    Nur bei Holz und Pufferspeicher wird gedrosselt. Wärmepumpe und Gas/Öl regeln ihre
    Vorlauftemperatur selbst – dort ist das Angebot immer „normal“.
    Das Wärmeangebot ist das Wärmste aus Kessel, Puffer oben und Vorlauf: Ein Vorlauffühler
    am Rohr kühlt ab, wenn kein Heizkörper offen ist, und darf darum nicht allein entscheiden
    (sonst: kein Fluss -> kalt -> Ventile zu -> kein Fluss).
    """
    if art not in ("holz", "puffer"):
        return "normal"
    werte = [x for x in (kessel, puffer_oben, vorlauf) if x is not None]
    if not werte:
        return "unbekannt"
    w = max(werte)
    mitte = max([x for x in (puffer_mitte, vorlauf) if x is not None] or [w])
    if w >= float(opt.get("kessel_voll", 72.0)) and mitte >= float(opt["vorlauf_voll"]):
        return "voll"
    if w < float(opt["vorlauf_kalt"]) + 8:
        return "kalt"
    if w < float(opt["vorlauf_schwach"]):
        return "schwach"
    return "normal"


def soll_wirksam(soll: float, quelle: str, vorrang: bool, opt: dict) -> tuple[float, str]:
    """Kein Vorheizen über das Soll. Nur bei schwacher Wärmequelle bekommen Nebenräume etwas weniger."""
    if quelle == "schwach" and not vorrang and float(opt["minus_schwach"]) > 0:
        return soll - float(opt["minus_schwach"]), "schwach"
    return soll, "normal"


def ventil_grenze(quelle: str, vorrang: bool, opt: dict) -> int:
    if quelle == "kalt":
        g = int(opt["ventil_max_kalt"])
        return min(100, g + 20) if vorrang else g
    if quelle == "schwach" and not vorrang:
        return int(opt["ventil_max_schwach"])
    return 100


def zweipunkt(an: bool | None, ist: float | None, soll: float, soll_eff: float, trend: float | None,
              hyst: float, lag_h: float = DEF_LAG_H, hyst_unten: float | None = None) -> bool | None:
    """Auf/Zu mit Schaltabstand und Vorausschau.

    Aus, sobald die vorausgesagte Temperatur das Soll + Schaltabstand (oben) erreicht.
    Wieder an, wenn es Soll − Schaltabstand (unten) unterschreitet. Dazwischen bleibt es, wie es ist.
    Ohne eigenen Wert für unten gilt der Schaltabstand für beide Seiten. 0 K ist erlaubt.
    """
    if ist is None:
        return an
    unten = hyst if hyst_unten is None else hyst_unten
    prog = ist + max(0.0, trend or 0.0) * lag_h
    if prog >= soll_eff + hyst:
        return False
    if ist <= min(soll, soll_eff) - unten:
        return True
    if an is None:
        return ist < soll_eff
    return an


def schutz(kessel: float | None, ab: float, war_an: bool) -> bool:
    """Überhitzungsschutz Kessel (wie die CCU): an ab der Grenze, aus erst 5 K darunter.
    Fällt der Fühler aus, bleibt der letzte Zustand – ein laufender Schutz wird nie wegen
    eines Funkausfalls beendet."""
    if kessel is None:
        return war_an
    if kessel >= ab:
        return True
    if kessel < ab - 5:
        return False
    return war_an


def trv_ziel(pct: int, hat_ventil_vorgabe: bool, trv_ist: float | None, raum_ist: float | None,
             tmin: float = 5.0, tmax: float = 30.0) -> float:
    """Welchen Sollwert bekommt das Heizkörperthermostat, damit es so weit öffnet wie gewünscht?"""
    if pct <= 0:
        ziel = 5.0
    elif hat_ventil_vorgabe or pct >= 100:
        ziel = 35.0 if hat_ventil_vorgabe else 30.0
    else:
        basis = trv_ist if trv_ist is not None else (raum_ist if raum_ist is not None else 18.0)
        ziel = min(30.0, round((basis - 0.3 + 2.5 * pct / 100) * 2) / 2)
    return max(tmin, min(tmax, ziel))


def trend_kh(punkte: list[tuple[float, float]], jetzt: float, fenster_s: float = 90 * 60) -> float | None:
    """Lineare Steigung (K/h) aus Liste (Zeitstempel, Wert)."""
    pts = [p for p in punkte if jetzt - p[0] <= fenster_s]
    if len(pts) < 2 or pts[-1][0] - pts[0][0] < 20 * 60:
        return None
    mx = sum(p[0] for p in pts) / len(pts)
    my = sum(p[1] for p in pts) / len(pts)
    sxx = sum((p[0] - mx) ** 2 for p in pts)
    if sxx <= 0:
        return None
    b = sum((p[0] - mx) * (p[1] - my) for p in pts) / sxx
    return round(b * 3600, 2)
