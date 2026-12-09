"""Vorheizen, Fenster-Erkennung, Urlaub, Lernfortschritt und Wochenbericht.

Reine Logik ohne Home-Assistant-Abhängigkeit, damit sie getestet werden kann.
"""
from __future__ import annotations

MAX_VORLAUF_MIN = 180   # nie früher als 3 h vor dem Heimkommen anfangen
FORTSCHRITT_VOLL = 150  # Lernschritte, ab denen ein Raum als „gut bekannt“ gilt


def vorheiz_start(ankunft_min: int, minuten_bis_warm: int | None) -> int | None:
    """Minute des Tages, ab der geheizt werden muss, damit es zur Ankunft warm ist."""
    if minuten_bis_warm is None:
        return None
    return ankunft_min - max(0, min(MAX_VORLAUF_MIN, int(minuten_bis_warm)))


def vorheizen_jetzt(jetzt_min: int, ankunft_min: int, minuten_bis_warm: int | None) -> bool:
    start = vorheiz_start(ankunft_min, minuten_bis_warm)
    return start is not None and start <= jetzt_min < ankunft_min


def erste_ankunft(zeiten: list[int | None]) -> int | None:
    """Früheste typische Heimkommzeit aller Personen."""
    z = [x for x in zeiten if x is not None]
    return min(z) if z else None


def fenster_sturz(punkte: list[tuple[float, float]], now: float, abfall_k: float, fenster_s: int = 600) -> bool:
    """Plötzlicher Temperatursturz: in den letzten 10 Minuten um mindestens abfall_k gefallen."""
    alt = [w for ts, w in punkte if now - fenster_s - 120 <= ts <= now - fenster_s + 300]
    neu = [w for ts, w in punkte if now - ts <= 180]
    if not alt or not neu:
        return False
    return max(alt) - neu[-1] >= abfall_k


def urlaub(weg_seit_h: list[float | None], ab_h: float) -> bool:
    """Alle Personen sind seit mindestens ab_h Stunden weg."""
    if not weg_seit_h or any(x is None for x in weg_seit_h):
        return False
    return min(weg_seit_h) >= ab_h  # type: ignore[type-var]


def fortschritt(lernschritte: int) -> int:
    return max(0, min(100, round(100 * lernschritte / FORTSCHRITT_VOLL)))


def wochenbericht(z: dict, en: bool = False) -> str:
    """Kurzer Text aus den Zählern der Woche (Deutsch oder Englisch)."""
    T = {
        "lernschritte": ("{} neue Lernschritte", "{} new learning steps"),
        "vorschlaege": ("{} neue Vorschläge", "{} new suggestions"),
        "entschieden": ("{} freigegeben, {} abgelehnt", "{} approved, {} rejected"),
        "licht": ("{}× Licht automatisch geschaltet", "lights switched automatically {}×"),
        "vorheizen": ("{}× vorgeheizt", "pre-heated {}×"),
        "fenster": ("{}× offenes Fenster erkannt", "open window detected {}×"),
        "holz": ("{}× Holz nachgelegt", "wood added {}×"),
        "start": ("Diese Woche: ", "This week: "),
    }
    i = 1 if en else 0
    teile = [T["lernschritte"][i].format(z.get("lernschritte", 0))]
    if z.get("vorschlaege"):
        teile.append(T["vorschlaege"][i].format(z["vorschlaege"]))
    if z.get("freigegeben") or z.get("abgelehnt"):
        teile.append(T["entschieden"][i].format(z.get("freigegeben", 0), z.get("abgelehnt", 0)))
    for k in ("licht", "vorheizen", "fenster", "holz"):
        if z.get(k):
            teile.append(T[k][i].format(z[k]))
    return T["start"][i] + ", ".join(teile) + "."
