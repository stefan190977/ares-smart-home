"""Diagnose-Download: alles, was bei der Fehlersuche hilft – ohne Namen und Orte."""
from __future__ import annotations

from typing import Any

from homeassistant.components.diagnostics import async_redact_data
from homeassistant.config_entries import ConfigEntry
from homeassistant.core import HomeAssistant

from .const import DOMAIN, VERSION

ZU_SCHWAERZEN = {"persons", "person", "name", "zuletzt_heim", "zuletzt_weg", "titel", "text", "details", "komfort_verlauf"}


async def async_get_config_entry_diagnostics(hass: HomeAssistant, entry: ConfigEntry) -> dict[str, Any]:
    brain = hass.data.get(DOMAIN, {}).get(entry.entry_id)
    info: dict[str, Any] = {
        "version": VERSION,
        "einstellungen": async_redact_data({**entry.data, **entry.options}, ZU_SCHWAERZEN),
    }
    if brain is None:
        return info
    d = brain.data
    info.update({
        "urlaub": brain.urlaub,
        "raeume": async_redact_data(brain.raum_status, ZU_SCHWAERZEN),
        "raum_wissen": {rid: {k: v for k, v in rd.items() if k in ("lernen", "aktiv")} for rid, rd in d.get("raeume", {}).items()},
        "komfort_slots": {rid: len(v) for rid, v in d.get("komfort", {}).items()},
        "holz": {k: v for k, v in brain.holz_status.items() if k != "letzte_nachlegen"},
        "holz_ereignisse": len(d.get("holz", {}).get("events", [])),
        "personen": len(d.get("personen", {})),
        "lichter_beobachtet": len(d.get("lichter", {})),
        "regeln": {k: len(v) for k, v in d.get("regeln", {}).items()},
        "vorschlaege_offen": [{"id_art": v.quelle, "sicherheit": v.sicherheit} for v in brain.vorschlaege.offen.values()],
        "vorschlaege_abgelehnt": len(brain.vorschlaege.abgelehnt),
        "woche": d.get("woche", {}),
    })
    return info
