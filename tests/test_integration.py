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
    start -= timedelta(days=start.weekday())  # Montag: drei Werktage hintereinander
    for d in range(3):
        freezer.move_to(start + timedelta(days=d))
        hass.states.async_set("climate.wz", "heat", {"temperature": 20, "current_temperature": 19})
        await hass.async_block_till_done()
        hass.states.async_set("climate.wz", "heat", {"temperature": 21, "current_temperature": 19}, context=user)
        await hass.async_block_till_done()
    vs = hass.states.get("sensor.ares_smart_home_vorschlaege")
    ids = [v["id"] for v in vs.attributes["offen"]]
    assert any(i.startswith("komfort|wohnzimmer|") for i in ids), ids


async def test_fenster_erkennung_und_diagnose(hass, freezer):
    from custom_components.ares_smart_home.diagnostics import async_get_config_entry_diagnostics

    entry = await _setup(hass)
    events = []
    hass.bus.async_listen("ares_smart_home_fenster", lambda e: events.append(e))
    brain = hass.data[DOMAIN][entry.entry_id]
    for i, t in enumerate([21.0, 21.0, 21.0, 21.0, 21.0, 21.0, 20.2]):
        hass.states.async_set("climate.wz", "heat", {"temperature": 21, "current_temperature": t, "hvac_action": "heating"})
        freezer.tick(timedelta(minutes=2))
        brain._zyklus()
        await hass.async_block_till_done()
    assert events and events[0].data["raum"] == "wohnzimmer"
    assert brain.raum_status["wohnzimmer"]["fenster_vermutet"]
    diag = await async_get_config_entry_diagnostics(hass, entry)
    assert diag["version"] and "wohnzimmer" in diag["raeume"]
    assert diag["einstellungen"]["persons"] == "**REDACTED**"


async def test_vorheizen_vorschlag_und_ausfuehren(hass, freezer):
    entry = await _setup(hass)
    brain = hass.data[DOMAIN][entry.entry_id]
    calls = async_mock_service(hass, "climate", "set_temperature")
    brain.data["raeume"]["wohnzimmer"] = {"aktiv": {"gain": 0.05, "loss": 0.02, "n_gain": 100, "n_loss": 100}}
    brain.data["personen"]["person.kind"] = {"zeiten_werktag": [910, 905, 915, 910], "zeiten_frei": []}
    freezer.move_to(dt_util.as_utc(dt_util.now().replace(year=2026, month=12, day=9, hour=12, minute=0)))  # Mittwoch
    brain._zyklus()
    vid = "vorheizen|wohnzimmer|werktag"
    assert vid in brain.vorschlaege.offen
    assert brain.vorschlaege.offen[vid].sicherheit > 0
    await brain.async_freigabe(vid, True)
    assert brain.data["regeln"]["vorheizen"]["wohnzimmer|werktag"]["minute"] == 910
    # kurz vor der Ankunft, niemand zu Hause, Raum kalt -> heizt vor
    hass.states.async_set("climate.wz", "heat", {"temperature": 18, "current_temperature": 18, "hvac_action": "idle"})
    brain._zyklus()
    freezer.move_to(dt_util.as_utc(dt_util.now().replace(hour=15, minute=0)))
    brain._minute()
    await hass.async_block_till_done()
    assert calls and calls[-1].data["temperature"] == 21.0
    # nur einmal am Tag
    n = len(calls)
    brain._minute()
    await hass.async_block_till_done()
    assert len(calls) == n


async def test_sicherheit_grenzen_pause_bremse(hass):
    entry = await _setup(hass)
    brain = hass.data[DOMAIN][entry.entry_id]
    calls = async_mock_service(hass, "climate", "set_temperature")
    hass.states.async_set("climate.wz", "heat", {"temperature": 20, "current_temperature": 19, "min_temp": 7, "max_temp": 30})
    # Temperaturgrenze: nie über 25 °C (Standard)
    assert brain._aktion("climate", "set_temperature", {"entity_id": "climate.wz", "temperature": 29})
    await hass.async_block_till_done()
    assert calls[-1].data["temperature"] == 25.0
    # Pause-Schalter
    await hass.services.async_call("switch", "turn_off", {"entity_id": "switch.ares_smart_home_automatik"}, blocking=True)
    assert hass.states.get("switch.ares_smart_home_automatik").state == "off"
    assert not brain._aktion("climate", "set_temperature", {"entity_id": "climate.wz", "temperature": 21})
    await hass.services.async_call("switch", "turn_on", {"entity_id": "switch.ares_smart_home_automatik"}, blocking=True)
    # Bremse: zu viele Aktionen -> ARES pausiert sich selbst
    for _ in range(40):
        brain._aktion("climate", "set_temperature", {"entity_id": "climate.wz", "temperature": 21})
    assert not brain.aktiv
    await hass.async_block_till_done()
    assert hass.states.get("switch.ares_smart_home_automatik").state == "off"


async def test_puffer_und_sprache(hass):
    hass.config.language = "en"
    hass.states.async_set("sensor.puffer_oben", "45")
    opts = {**OPTS, "waermeerzeuger": "puffer", "boiler_sensor": "sensor.puffer_oben", "puffer_min": 40, "sprache": "de"}
    entry = MockConfigEntry(domain=DOMAIN, data={}, options=opts)
    entry.add_to_hass(hass)
    assert await hass.config_entries.async_setup(entry.entry_id)
    await hass.async_block_till_done()
    brain = hass.data[DOMAIN][entry.entry_id]
    assert brain.en is False  # Einstellung schlägt Systemsprache
    brain._zyklus()
    assert brain.holz_status["art"] == "puffer"
    assert hass.states.get("sensor.ares_smart_home_status").attributes["sprache"] == "de"


async def test_alle_einstellungsseiten_oeffnen(hass):
    """Jede Seite im Einstellungsmenü muss sich öffnen und darstellen lassen."""
    import voluptuous_serialize
    from homeassistant.helpers import config_validation as cv

    entry = await _setup(hass)
    r = await hass.config_entries.options.async_init(entry.entry_id)
    for step in r["menu_options"]:
        if step in ("fertig", "raeume"):
            continue
        r0 = await hass.config_entries.options.async_init(entry.entry_id)
        r1 = await hass.config_entries.options.async_configure(r0["flow_id"], {"next_step_id": step})
        assert r1["type"] in (FlowResultType.FORM, FlowResultType.MENU), (step, r1)
        if r1.get("data_schema") is not None:
            voluptuous_serialize.convert(r1["data_schema"], custom_serializer=cv.custom_serializer)
        hass.config_entries.options.async_abort(r0["flow_id"])
