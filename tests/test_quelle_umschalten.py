"""Holz ↔ Gas umschalten: ohne Neuladen, Thermostate bleiben unberührt."""
from unittest.mock import patch

from custom_components.ares_smart_home.const import DOMAIN
from tests.test_raumregelung import PLAN, _setup

SEL = "select.ares_smart_home_waermequelle"


async def test_umschalten_ohne_neuladen(hass):
    hass.states.async_set("sensor.kessel", "60")
    with patch("custom_components.ares_smart_home.brain.AresBrain._holz_lernen", return_value=None):
        entry, calls = await _setup(hass, {"waermeerzeuger": "holz", "boiler_sensor": "sensor.kessel",
                                           "waermequellen_auswahl": ["holz", "kessel:gas"], "sprache": "de"})
        eid = "climate.ares_wohnzimmer"
        await hass.services.async_call(DOMAIN, "heizplan_setzen", {"entity_id": eid, "plan": PLAN}, blocking=True)
        await hass.async_block_till_done()
        brain = hass.data[DOMAIN][entry.entry_id]
        brain.data["raeume"].setdefault("wohnzimmer", {}).update(lernen={"gain": 1}, quelle="holz")
        weg = []
        hass.bus.async_listen("state_changed", lambda e: weg.append(e.data["entity_id"]) if (
            e.data["new_state"] and e.data["new_state"].state == "unavailable"
            and e.data["entity_id"].split(".")[0] in ("climate", "select")) else None)
        holz = [s.entity_id for s in hass.states.async_all("sensor") if s.entity_id.endswith("_holz")]
        assert len(holz) == 1
        calls.clear()
        for ziel, quelle in (("Gasheizung", "kessel"), ("Holzvergaser", "holz"), ("Gasheizung", "kessel"), ("Holzvergaser", "holz")):
            await hass.services.async_call("select", "select_option", {"entity_id": SEL, "option": ziel}, blocking=True)
            await hass.async_block_till_done()
            assert hass.states.get(SEL).state == ziel
            assert hass.data[DOMAIN][entry.entry_id] is brain and brain.erzeuger == quelle
            assert (hass.states.get(holz[0]).state != "unavailable") == (quelle == "holz")
            assert brain.data["raeume"]["wohnzimmer"]["lernen"]["gain"] == 1
        assert not weg and not calls
        assert set(brain.data["raeume"]["wohnzimmer"]["je_quelle"]) == {"holz", "kessel:gas"}
        assert await hass.config_entries.async_reload(entry.entry_id)
        await hass.async_block_till_done()
        assert hass.states.get(holz[0]).state != "unavailable"
