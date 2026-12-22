"""Pufferspeicher und Abbrand: wie voll ist der Puffer, brennt der Kessel, wann muss Holz nach?

Reine Logik ohne Home Assistant.

- Ladung: Mittel aller Pufferschichten zwischen „leer“ (nutzbare Mindesttemperatur) und „voll“.
- Energie: nur mit bekannter Puffergröße (Liter) – 1 Liter Wasser speichert 1,163 Wh pro Kelvin.
- Abbrand: aus der Abgastemperatur (hoch oder schnell steigend = brennt).
- Nachlegen um: Wie schnell kühlt der Puffer gerade ab (oder – gelernt – bei dieser
  Außentemperatur)? Daraus die Zeit, bis der Vorlauf die gelernte Nachlege-Grenze erreicht.
"""
from __future__ import annotations

import statistics as st

WH_PRO_L_K = 1.163
ABGAS_AN = 80.0          # °C: darüber brennt der Kessel sicher
ABGAS_AN_STEIGEND = 50.0  # °C: darüber und schnell steigend = Abbrand beginnt
ABGAS_STEIGT = 30.0       # K/h
ABGAS_AUS = 55.0          # °C: darunter und nicht mehr steigend = ausgebrannt
MAX_STUNDEN = 48.0


def mittel(werte: list[float | None]) -> float | None:
    """Mittlere Puffertemperatur aus allen Schichten, die etwas melden."""
    w = [x for x in werte if x is not None]
    return round(st.mean(w), 1) if w else None


def ladung(mitte: float | None, t_leer: float, t_voll: float) -> int | None:
    """Ladezustand 0–100 %."""
    if mitte is None or t_voll <= t_leer:
        return None
    return int(round(max(0.0, min(1.0, (mitte - t_leer) / (t_voll - t_leer))) * 100))


def energie_kwh(liter: float | None, mitte: float | None, t_leer: float) -> float | None:
    """Nutzbare Wärme im Puffer (kWh) oberhalb der Mindesttemperatur."""
    if not liter or mitte is None:
        return None
    return round(max(0.0, liter * WH_PRO_L_K * (mitte - t_leer) / 1000), 1)


def abbrand(abgas: float | None, trend: float | None, war: bool, mangel: float | None = None,
            unter_seit_min: float | None = None, mangel_min: float = 30.0) -> bool:
    """Brennt der Kessel? Mit Schaltabstand, damit es nicht hin- und herspringt.

    Mit den Werten aus dem Kesselregler (Abgas bei Brennstoffmangel, z. B. 90 °C, und Messdauer,
    z. B. 30 min) gilt wie im Regler: aus erst, wenn das Abgas so lange unter dieser Grenze bleibt."""
    if abgas is None:
        return war
    t = trend or 0.0
    if mangel is not None:
        if abgas >= mangel + 5 or (abgas >= ABGAS_AN_STEIGEND and t >= ABGAS_STEIGT):
            return True
        if abgas < mangel and (unter_seit_min or 0) >= mangel_min:
            return False
        return war
    if abgas >= ABGAS_AN or (abgas >= ABGAS_AN_STEIGEND and t >= ABGAS_STEIGT):
        return True
    if abgas < ABGAS_AUS and t <= 0:
        return False
    return war


def ladepumpe(kessel: float | None, ein_ab: float, hysterese: float, war: bool) -> bool:
    """Läuft die Ladepumpe (Kreislaufpumpe Kessel → Puffer)? Wie im Kesselregler: ein ab, aus darunter."""
    if kessel is None:
        return war
    if kessel >= ein_ab:
        return True
    if kessel < ein_ab - hysterese:
        return False
    return war


def bucket(aussen: float | None) -> str | None:
    """Außentemperatur in 3-K-Stufen (… -3, 0, 3, 6 …)."""
    if aussen is None:
        return None
    return str(int(round(aussen / 3.0) * 3))


def entladung_lernen(tabelle: dict, aussen: float | None, k_pro_h: float, alpha: float = 0.2) -> dict:
    """Abkühlrate (K/h, positiv) für diese Außentemperatur gleitend merken."""
    b = bucket(aussen)
    if b is None or not 0.05 <= k_pro_h <= 15:
        return tabelle
    alt = tabelle.get(b)
    if alt:
        tabelle[b] = {"k_h": round(alt["k_h"] + alpha * (k_pro_h - alt["k_h"]), 2), "n": alt["n"] + 1}
    else:
        tabelle[b] = {"k_h": round(k_pro_h, 2), "n": 1}
    return tabelle


def entladung_fuer(tabelle: dict, aussen: float | None) -> float | None:
    """Gelernte Abkühlrate bei dieser Außentemperatur (nächste bekannte Stufe)."""
    if not tabelle or aussen is None:
        return None
    best = min(tabelle.items(), key=lambda kv: abs(float(kv[0]) - aussen))
    if abs(float(best[0]) - aussen) > 6:
        return None
    return best[1]["k_h"]


def entladung_aus_verlauf(oben: list[tuple[float, float]], abgas: list[tuple[float, float]],
                          aussen: list[tuple[float, float]], fenster_s: int = 3600) -> dict:
    """Aus dem Verlauf lernen: in jeder Stunde ohne Abbrand, wie schnell der Puffer oben abkühlt."""
    if len(oben) < 12:
        return {}

    def bei(serie, t0, t1):
        return [v for t, v in serie if t0 <= t < t1]

    raten: dict[str, list[float]] = {}
    t = oben[0][0]
    ende = oben[-1][0]
    while t + fenster_s <= ende:
        pts = [(ts, v) for ts, v in oben if t <= ts < t + fenster_s]
        ab = bei(abgas, t - 1800, t + fenster_s)
        au = bei(aussen, t, t + fenster_s)
        t += fenster_s
        if len(pts) < 6 or (ab and max(ab) >= ABGAS_AUS):
            continue
        mx = st.mean(p[0] for p in pts)
        my = st.mean(p[1] for p in pts)
        sxx = sum((p[0] - mx) ** 2 for p in pts)
        if sxx <= 0:
            continue
        k_h = -sum((p[0] - mx) * (p[1] - my) for p in pts) / sxx * 3600
        b = bucket(st.mean(au)) if au else None
        if b is not None and 0.05 <= k_h <= 15:
            raten.setdefault(b, []).append(k_h)
    return {b: {"k_h": round(st.median(v), 2), "n": len(v)} for b, v in raten.items() if len(v) >= 2}


def zeit_bis(wert: float | None, grenze: float | None, k_pro_h: float | None) -> float | None:
    """Stunden, bis `wert` bei dieser Abkühlrate die `grenze` erreicht (0 = schon erreicht)."""
    if wert is None or grenze is None:
        return None
    if wert <= grenze:
        return 0.0
    if not k_pro_h or k_pro_h <= 0.05:
        return None
    return min(MAX_STUNDEN, (wert - grenze) / k_pro_h)
