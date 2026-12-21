"""Batterien im ganzen Haus: einsammeln, einstufen, melden – reine Logik ohne Home Assistant."""
from __future__ import annotations

import re

# Hausakkus (Solarspeicher) und Handys sind keine Gerätebatterien
KEIN_GERAET = re.compile(r"\bsoc\b|_soc|soc_|ladestand|state_of_charge|akku_|_akku|powerstation|noah|speicher", re.I)
PLATTFORM_WEG = {"mobile_app", "browser_mod", "ares_smart_home", "template", "group"}


def stufe(wert: float | None, schwach: bool, warnen: float, kritisch: float) -> int:
    """0 = gut, 1 = bald tauschen, 2 = wichtig."""
    if schwach:
        return 1
    if wert is None:
        return 0
    if wert <= kritisch:
        return 2
    if wert <= warnen:
        return 1
    return 0


def neu_zu_melden(alt: dict[str, int], jetzt: dict[str, int]) -> list[str]:
    """Welche Batterien sind schlechter geworden als beim letzten Melden?"""
    return [e for e, s in jetzt.items() if s > alt.get(e, 0)]
