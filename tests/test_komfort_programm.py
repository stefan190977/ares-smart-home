"""Umschalten des Heizprogramms ist keine Handänderung (ARES regelt den Raum selbst)."""
from datetime import timedelta

from homeassistant.core import Context
from homeassistant.util import dt as dt_util

from custom_components.ares_smart_home.const import DOMAIN

from test_raumregelung import PLAN, _setup

EID = "climate.ares_wohnzimmer"


async def _bereit(hass):
    entry, _ = await _setup(hass)
    # wie nach einem Neustart: jetzt kennt ARES seine eigenen Thermostate und hört auf sie
    await hass.config_entries.async_reload(entry.entry_id)
    await hass.async_block_till_done()
    b = hass.data[DOMAIN][entry.entry_id]
    b._gestartet_um = dt_util.utcnow() - timedelta(hours=1)
    # Regler steht in Automatik auf der Heiztabelle
    hass.states.async_set(EID, "auto", {"temperature": 15.5, "von_hand": False}, context=Context())
    await hass.async_block_till_done()
    b.data["komfort"] = {}
    b._basis_soll.clear()
    return b


def _werte(b):
    return [w for s in b.data["komfort"].get("wohnzimmer", {}).values() for w in s.get("log", {}).values()]


async def test_programmwechsel_zaehlt_nicht(hass):
    b = await _bereit(hass)
    b.urlaub = True
    hass.states.async_set(EID, "auto", {"temperature": 16, "von_hand": False}, context=Context())
    await hass.async_block_till_done()
    assert _werte(b) == []
    assert b.urlaub is True  # beendet auch den Urlaubsmodus nicht


async def test_zurueck_auf_auto_zaehlt_nicht(hass):
    b = await _bereit(hass)
    hass.states.async_set(EID, "auto", {"temperature": 19, "von_hand": False}, context=Context(user_id="ich"))
    await hass.async_block_till_done()
    assert _werte(b) == []


async def test_von_hand_in_schritten_zaehlt_ganz(hass):
    b = await _bereit(hass)
    hass.states.async_set(EID, "auto", {"temperature": 16, "von_hand": False}, context=Context())
    await hass.async_block_till_done()
    for t in (16.5, 17, 17.5, 18):
        hass.states.async_set(EID, "auto", {"temperature": t, "von_hand": True}, context=Context(user_id="ich"))
        await hass.async_block_till_done()
    assert _werte(b) == [2.0]


async def test_echter_regler_meldet_von_hand(hass):
    entry, _ = await _setup(hass)
    await hass.services.async_call(DOMAIN, "heizplan_setzen", {"entity_id": EID, "plan": PLAN}, blocking=True)
    assert hass.states.get(EID).attributes["von_hand"] is False
    e = hass.data["entity_components"]["climate"].get_entity(EID) if "entity_components" in hass.data else None
    if e is None:
        from homeassistant.helpers.entity_component import DATA_INSTANCES
        e = hass.data[DATA_INSTANCES]["climate"].get_entity(EID)
    await e.async_set_temperature(temperature=24.5)
    await hass.async_block_till_done()
    assert hass.states.get(EID).attributes["von_hand"] is True


async def test_alte_notizen_einmalig_verwerfen(hass):
    b = await _bereit(hass)
    b.data["komfort"] = {"wohnzimmer": {"werktag|00:00-02:00": {"offset": 0.5, "log": {"2026-12-28": 0.5}}}}
    b.data.pop("komfort_bereinigt", None)
    b._komfort_bereinigen()
    s = b.data["komfort"]["wohnzimmer"]["werktag|00:00-02:00"]
    assert s["log"] == {} and s["offset"] == 0.5
