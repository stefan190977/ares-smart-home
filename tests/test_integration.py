"""Integrationstests mit echtem Home-Assistant-Kern."""
from datetime import timedelta
from unittest.mock import patch

from homeassistant.core import Context
from homeassistant.data_entry_flow import FlowResultType
from homeassistant.util import dt as dt_util
from pytest_homeassistant_custom_component.common import MockConfigEntry, async_mock_service

from custom_components.ares_smart_home.const import DOMAIN

OPTS = {
    "outdoor_sensor": "sensor.aussen",
    "rooms": [{"id": "wohnzimmer", "name": "Wohnzimmer", "climate": "climate.wz"}],
    "persons": ["person.kind"],
    "lights": ["light.flur", "light.kueche"],
    "boiler_sensor": "sensor.kessel",
    "flow_sensor": "sensor.vorlauf",
}


async def _setup(hass):
    hass.states.async_set("sun.sun", "below_horizon", {"elevation": -10})
    hass.states.async_set("sensor.aussen", "2")
    hass.states.async_set("sensor.kessel", "65")
    hass.states.async_set("sensor.vorlauf", "60")
    hass.states.async_set("climate.wz", "heat", {"temperature": 20, "current_temperature": 19, "hvac_action": "heating"})
    hass.states.async_set("person.kind", "not_home")
    hass.states.async_set("light.flur", "off")
    hass.states.async_set("light.kueche", "off")
    entry = MockConfigEntry(domain=DOMAIN, data={}, options=OPTS)
    entry.add_to_hass(hass)
    with patch("custom_components.ares_smart_home.brain.AresBrain._holz_lernen", return_value=None):
        assert await hass.config_entries.async_setup(entry.entry_id)
        await hass.async_block_till_done()
    return entry


async def test_config_flow(hass):
    r = await hass.config_entries.flow.async_init(DOMAIN, context={"source": "user"})
    assert r["type"] == FlowResultType.FORM
    r = await hass.config_entries.flow.async_configure(r["flow_id"], {})
    assert r["type"] == FlowResultType.CREATE_ENTRY
    entry = hass.config_entries.async_entries(DOMAIN)[0]
    r = await hass.config_entries.options.async_init(entry.entry_id)
    assert r["type"] == FlowResultType.MENU
    r = await hass.config_entries.options.async_configure(r["flow_id"], {"next_step_id": "raeume"})
    r = await hass.config_entries.options.async_configure(r["flow_id"], {"next_step_id": "raum_neu"})
    hass.states.async_set("climate.bad", "heat", {"temperature": 21})
    r = await hass.config_entries.options.async_configure(r["flow_id"], {"name": "Bad", "climate": "climate.bad"})
    assert r["type"] == FlowResultType.MENU
    r = await hass.config_entries.options.async_configure(r["flow_id"], {"next_step_id": "init"})
    r = await hass.config_entries.options.async_configure(r["flow_id"], {"next_step_id": "licht"})
    assert r["type"] == FlowResultType.FORM
    r = await hass.config_entries.options.async_configure(r["flow_id"], {"licht_treffer": 2, "dunkel_sonne": 0})
    r = await hass.config_entries.options.async_configure(r["flow_id"], {"next_step_id": "ansagen"})
    r = await hass.config_entries.options.async_configure(r["flow_id"], {"ansage_holz": True, "ruhe_von": "22:00:00", "ruhe_bis": "06:30:00"})
    r = await hass.config_entries.options.async_configure(r["flow_id"], {"next_step_id": "raeume"})
    r = await hass.config_entries.options.async_configure(r["flow_id"], {"next_step_id": "raum_waehlen"})
    r = await hass.config_entries.options.async_configure(r["flow_id"], {"raum": "bad"})
    assert r["step_id"] == "raum_bearbeiten"
    r = await hass.config_entries.options.async_configure(r["flow_id"], {"name": "Bad", "climate": "climate.bad", "vorrang": True, "lernen": True})
    r = await hass.config_entries.options.async_configure(r["flow_id"], {"next_step_id": "init"})
    r = await hass.config_entries.options.async_configure(r["flow_id"], {"next_step_id": "regeln"})
    r = await hass.config_entries.options.async_configure(r["flow_id"], {})
    r = await hass.config_entries.options.async_configure(r["flow_id"], {"next_step_id": "fertig"})
    assert r["type"] == FlowResultType.CREATE_ENTRY
    await hass.async_block_till_done()
    assert entry.options["rooms"][0]["id"] == "bad"
    assert entry.options["rooms"][0]["vorrang"] is True
    assert entry.options["licht_treffer"] == 2 and entry.options["ansage_holz"] is True


async def test_sensoren(hass):
    await _setup(hass)
    assert hass.states.get("sensor.ares_smart_home_status").state == "lernt"
    assert hass.states.get("sensor.ares_smart_home_vorschlaege").state == "0"
    assert hass.states.get("sensor.ares_smart_home_raum_wohnzimmer") is not None
    assert hass.states.get("sensor.ares_smart_home_holz") is not None
    assert hass.states.get("sensor.ares_smart_home_anwesenheit").state == "0"


async def test_licht_lernen_und_ausfuehren(hass, freezer):
    await _setup(hass)
    turn_on = async_mock_service(hass, "light", "turn_on")
    user = Context(user_id="u1")
    tag = dt_util.now().replace(hour=17, minute=0)
    for d in range(3):
        freezer.move_to(tag + timedelta(days=d))
        hass.states.async_set("person.kind", "home")
        await hass.async_block_till_done()
        freezer.tick(timedelta(minutes=2))
        hass.states.async_set("light.flur", "on", context=user)
        await hass.async_block_till_done()
        hass.states.async_set("light.flur", "off")
        hass.states.async_set("person.kind", "not_home")
        await hass.async_block_till_done()
    vs = hass.states.get("sensor.ares_smart_home_vorschlaege")
    assert vs.state == "1"
    vid = vs.attributes["offen"][0]["id"]
    assert vid == "licht|person.kind|light.flur"
    await hass.services.async_call(DOMAIN, "freigabe", {"id": vid, "ok": True}, blocking=True)
    await hass.async_block_till_done()
    assert hass.states.get("sensor.ares_smart_home_vorschlaege").state == "0"
    # Heimkommen im Dunkeln -> ARES schaltet Flur ein
    hass.states.async_set("person.kind", "home")
    await hass.async_block_till_done()
    assert turn_on and turn_on[-1].data["entity_id"] == ["light.flur"]
    anw = hass.states.get("sensor.ares_smart_home_anwesenheit")
    assert anw.state == "1"
    assert anw.attributes["personen"]["person.kind"]["erstes_licht"] in ("light.flur", "flur")


async def test_komfort_vorschlag(hass, freezer):
    await _setup(hass)
    user = Context(user_id="u1")
    start = dt_util.now().replace(hour=7, minute=10)
    for d in range(3):
        freezer.move_to(start + timedelta(days=d))
        hass.states.async_set("climate.wz", "heat", {"temperature": 20, "current_temperature": 19})
        await hass.async_block_till_done()
        hass.states.async_set("climate.wz", "heat", {"temperature": 21, "current_temperature": 19}, context=user)
        await hass.async_block_till_done()
    vs = hass.states.get("sensor.ares_smart_home_vorschlaege")
    ids = [v["id"] for v in vs.attributes["offen"]]
    assert any(i.startswith("komfort|wohnzimmer|") for i in ids), ids
