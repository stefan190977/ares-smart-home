"""Integrationstest: ARES regelt einen Raum mit zwei Thermostaten, zwei Fühlern und zwei Fenstern."""
from unittest.mock import patch

from pytest_homeassistant_custom_component.common import MockConfigEntry, async_mock_service

from custom_components.ares_smart_home.const import DOMAIN

OPTS = {
    "outdoor_sensor": "sensor.aussen",
    "waermeerzeuger": "waermepumpe",
    "rooms": [{"id": "wohnzimmer", "name": "Wohnzimmer", "climate": "climate.wz_links",
               "weitere_thermostate": ["climate.wz_rechts"],
               "temperature_sensor": "sensor.wz_a", "weitere_fuehler": ["sensor.wz_b"], "fuehler_mischung": "mittel",
               "window_sensor": "binary_sensor.wz_f1", "weitere_fenster": ["binary_sensor.wz_f2"],
               "ares_regelt": True}],
}

PLAN = {"aktiv": "auto", "programme": [{"id": "p1", "name": "Normal", "wann": "immer", "uebrig": 17,
                                        "tage": {"0": [{"von": "00:00", "bis": "24:00", "t": 21}],
                                                 **{str(i): "=" for i in range(1, 7)}}}]}


async def _setup(hass, extra=None):
    hass.states.async_set("sun.sun", "below_horizon", {"elevation": -10})
    hass.states.async_set("sensor.aussen", "2")
    for e in ("climate.wz_links", "climate.wz_rechts"):
        hass.states.async_set(e, "heat", {"temperature": 20, "current_temperature": 19, "min_temp": 5, "max_temp": 30})
    hass.states.async_set("sensor.wz_a", "19.0")
    hass.states.async_set("sensor.wz_b", "20.0")
    hass.states.async_set("binary_sensor.wz_f1", "off")
    hass.states.async_set("binary_sensor.wz_f2", "off")
    entry = MockConfigEntry(domain=DOMAIN, data={}, options={**OPTS, **(extra or {})})
    entry.add_to_hass(hass)
    with patch("custom_components.ares_smart_home.brain.AresBrain._holz_lernen", return_value=None):
        assert await hass.config_entries.async_setup(entry.entry_id)
        await hass.async_block_till_done()
    # erst nach dem Laden von „climate“ ersetzen, sonst überschreibt die echte Plattform die Attrappen
    calls = async_mock_service(hass, "climate", "set_temperature")
    async_mock_service(hass, "climate", "set_hvac_mode")
    return entry, calls


async def test_raum_wird_geregelt(hass):
    entry, calls = await _setup(hass)
    st = hass.states.get("climate.ares_wohnzimmer")
    assert st is not None
    await hass.services.async_call(DOMAIN, "heizplan_setzen", {"entity_id": "climate.ares_wohnzimmer", "plan": PLAN},
                                   blocking=True)
    await hass.async_block_till_done()
    st = hass.states.get("climate.ares_wohnzimmer")
    assert st.state == "auto"
    assert st.attributes["temperature"] == 21
    assert st.attributes["current_temperature"] == 19.5  # Mittelwert aus 19 und 20
    assert st.attributes["hvac_action"] == "heating"
    # beide Thermostate wurden voll aufgedreht
    ziele = {c.data["entity_id"]: c.data["temperature"] for c in calls}
    assert ziele.get("climate.wz_links") == 30 and ziele.get("climate.wz_rechts") == 30


async def test_ein_fenster_offen_alles_zu(hass):
    entry, calls = await _setup(hass)
    await hass.services.async_call(DOMAIN, "heizplan_setzen", {"entity_id": "climate.ares_wohnzimmer", "plan": PLAN},
                                   blocking=True)
    calls.clear()
    hass.states.async_set("climate.wz_links", "heat", {"temperature": 30, "current_temperature": 19})
    hass.states.async_set("climate.wz_rechts", "heat", {"temperature": 30, "current_temperature": 19})
    hass.states.async_set("binary_sensor.wz_f2", "on")
    await hass.services.async_call("climate", "set_preset_mode",
                                   {"entity_id": "climate.ares_wohnzimmer", "preset_mode": "none"}, blocking=True)
    await hass.async_block_till_done()
    st = hass.states.get("climate.ares_wohnzimmer")
    assert st.attributes["fenster"] is True
    ziele = {c.data["entity_id"]: c.data["temperature"] for c in calls}
    assert ziele.get("climate.wz_links") == 5 and ziele.get("climate.wz_rechts") == 5


async def test_nur_heute(hass):
    entry, calls = await _setup(hass)
    await hass.services.async_call(DOMAIN, "nur_heute", {"entity_id": "climate.ares_wohnzimmer", "temperatur": 22.5,
                                                         "bis": "23:59"}, blocking=True)
    await hass.async_block_till_done()
    st = hass.states.get("climate.ares_wohnzimmer")
    assert st.attributes["temperature"] == 22.5
    assert st.attributes["nur_heute"]["t"] == 22.5



async def test_testmodus_schaltet_nichts(hass):
    """Testmodus: ARES rechnet und schreibt auf, ruft aber keinen Dienst am Thermostat auf."""
    entry, calls = await _setup(hass, {"testmodus": True, "testmodus_seit": "2026-12-21"})
    await hass.services.async_call(DOMAIN, "heizplan_setzen", {"entity_id": "climate.ares_wohnzimmer", "plan": PLAN},
                                   blocking=True)
    await hass.async_block_till_done()
    assert not [c for c in calls if c.data["entity_id"] in ("climate.wz_links", "climate.wz_rechts")]
    b = hass.data[DOMAIN][entry.entry_id]
    log = b.data["test"]["log"]
    assert b.data["test"]["anzahl"] >= 2
    assert {x["entity"] for x in log} >= {"climate.wz_links", "climate.wz_rechts"}
    assert log[-1]["wirklich"] == 20 and log[-1]["wert"] == 30


async def test_ccu_macht_auf_ares_dreht_nicht_zu(hass):
    """Stellt jemand anderes (CCU) das Thermostat auf 30 °C, dreht ARES es nicht wieder zu."""
    import time as _t

    entry, calls = await _setup(hass)
    from homeassistant.helpers.entity_component import DATA_INSTANCES

    eid = hass.data[DOMAIN + "_regler"]["wohnzimmer"]
    reg = hass.data[DATA_INSTANCES]["climate"].get_entity(eid)
    # ARES hat zuletzt 30 gesendet – jetzt so tun, als sei der Raum warm und ARES wollte zu
    for st in reg.trv_stand.values():
        st.update(ziel=12.0, ts=_t.time() - 300, pct=0)
    hass.states.async_set("climate.wz_links", "heat", {"temperature": 30, "current_temperature": 22, "min_temp": 5, "max_temp": 30})
    calls.clear()
    await reg._zyklus(sofort=True)
    await hass.async_block_till_done()
    assert not [c for c in calls if c.data["entity_id"] == "climate.wz_links" and c.data.get("temperature", 99) < 30]
    assert reg.trv_stand["climate.wz_links"]["fremd_art"] == "auf"


async def test_kesselschutz_84_alles_auf_auch_im_test(hass):
    """Kessel ab 84 °C: ARES dreht alle Thermostate voll auf – auch bei warmem Raum, offenem Fenster, Aus und Testmodus."""
    from homeassistant.helpers.entity_component import DATA_INSTANCES

    hass.states.async_set("sensor.kessel_ccu", "60")
    entry, calls = await _setup(hass, {"kesselschutz_fuehler": "sensor.kessel_ccu", "reg_schutz_ab": 84,
                                       "testmodus": True})
    eid = hass.data[DOMAIN + "_regler"]["wohnzimmer"]
    reg = hass.data[DATA_INSTANCES]["climate"].get_entity(eid)
    await hass.services.async_call("climate", "set_hvac_mode", {"entity_id": eid, "hvac_mode": "off"}, blocking=True)
    hass.states.async_set("binary_sensor.wz_f1", "on")
    hass.states.async_set("sensor.kessel_ccu", "84.2")
    calls.clear()
    await reg._zyklus(sofort=True)
    await hass.async_block_till_done()
    ziele = {c.data["entity_id"]: c.data["temperature"] for c in calls}
    assert ziele.get("climate.wz_links") == 30 and ziele.get("climate.wz_rechts") == 30
    assert reg.schutz_an
    # Fühler fällt kurz aus: Schutz bleibt
    hass.states.async_set("sensor.kessel_ccu", "unavailable")
    await reg._zyklus(sofort=True)
    assert reg.schutz_an
    # erst 5 K unter der Grenze ist Schluss
    hass.states.async_set("sensor.kessel_ccu", "80")
    await reg._zyklus(sofort=True)
    assert reg.schutz_an
    hass.states.async_set("sensor.kessel_ccu", "78.5")
    await reg._zyklus(sofort=True)
    assert not reg.schutz_an


async def test_nach_kesselschutz_zurueckdrehen_ist_keine_handaenderung(hass):
    import time as _t
    from homeassistant.helpers.entity_component import DATA_INSTANCES

    hass.states.async_set("sensor.kessel_ccu", "60")
    entry, calls = await _setup(hass, {"kesselschutz_fuehler": "sensor.kessel_ccu", "reg_schutz_ab": 84})
    await hass.services.async_call(DOMAIN, "heizplan_setzen", {"entity_id": "climate.ares_wohnzimmer", "plan": PLAN},
                                   blocking=True)
    eid = hass.data[DOMAIN + "_regler"]["wohnzimmer"]
    reg = hass.data[DATA_INSTANCES]["climate"].get_entity(eid)
    reg._schutz_ende = _t.time() - 60   # Schutz gerade vorbei
    for st in reg.trv_stand.values():
        st.update(ziel=30.0, ts=_t.time() - 300, pct=100)
    hass.states.async_set("climate.wz_links", "heat", {"temperature": 12, "current_temperature": 19, "min_temp": 5, "max_temp": 30})
    await reg._zyklus(sofort=True)
    await hass.async_block_till_done()
    assert "hand" not in reg.daten


async def test_nach_neustart_eigene_oeffnung_ist_nicht_fremd(hass):
    """ARES hatte selbst auf 30 °C gestellt – nach einem Neustart gilt das nicht als „CCU hat aufgemacht“."""
    from homeassistant.helpers.entity_component import DATA_INSTANCES

    entry, calls = await _setup(hass)
    eid = hass.data[DOMAIN + "_regler"]["wohnzimmer"]
    reg = hass.data[DATA_INSTANCES]["climate"].get_entity(eid)
    reg.daten["trv_ziel"] = {"climate.wz_links": 30.0, "climate.wz_rechts": 30.0}
    reg.trv_stand.clear()  # wie nach einem Neustart
    hass.states.async_set("climate.wz_links", "heat", {"temperature": 30, "current_temperature": 23, "min_temp": 5, "max_temp": 30})
    hass.states.async_set("sensor.wz_a", "23.0")
    hass.states.async_set("sensor.wz_b", "23.0")
    calls.clear()
    await reg._zyklus(sofort=True)
    await hass.async_block_till_done()
    assert not reg.trv_stand["climate.wz_links"].get("fremd_bis")
    assert [c for c in calls if c.data["entity_id"] == "climate.wz_links" and c.data["temperature"] == 5]


async def test_moduswahl_beendet_offen_halten(hass):
    import time as _t
    from homeassistant.helpers.entity_component import DATA_INSTANCES

    entry, calls = await _setup(hass)
    eid = hass.data[DOMAIN + "_regler"]["wohnzimmer"]
    reg = hass.data[DATA_INSTANCES]["climate"].get_entity(eid)
    reg.trv_stand.clear()
    hass.states.async_set("climate.wz_links", "heat", {"temperature": 30, "current_temperature": 23, "min_temp": 5, "max_temp": 30})
    hass.states.async_set("sensor.wz_a", "23.0")
    hass.states.async_set("sensor.wz_b", "23.0")
    await reg._zyklus(sofort=True)
    assert reg.trv_stand["climate.wz_links"]["fremd_bis"] > _t.time()   # gilt als „von außen offen“
    calls.clear()
    from homeassistant.components.climate import HVACMode
    await reg.async_set_hvac_mode(HVACMode.AUTO)   # Dienst ist im Test eine Attrappe
    await hass.async_block_till_done()
    await reg._zyklus(sofort=True)
    await hass.async_block_till_done()
    assert not reg.trv_stand["climate.wz_links"]["fremd_bis"]
    assert [c for c in calls if c.data["entity_id"] == "climate.wz_links" and c.data["temperature"] == 5]


async def test_testmodus_pro_raum(hass):
    from homeassistant.helpers.entity_component import DATA_INSTANCES

    entry, calls = await _setup(hass)
    eid = hass.data[DOMAIN + "_regler"]["wohnzimmer"]
    reg = hass.data[DATA_INSTANCES]["climate"].get_entity(eid)
    await hass.services.async_call(DOMAIN, "testmodus", {"entity_id": eid, "an": True}, blocking=True)
    await hass.async_block_till_done()
    assert hass.states.get(eid).attributes["testmodus"] is True
    calls.clear()
    reg.trv_stand.clear()
    await reg._zyklus(sofort=True)
    await hass.async_block_till_done()
    assert not calls  # im Test wird nichts geschaltet
    await hass.services.async_call(DOMAIN, "testmodus", {"entity_id": eid, "an": False}, blocking=True)
    await hass.async_block_till_done()
    assert hass.states.get(eid).attributes["testmodus"] is False


async def test_luftfeuchte_im_regler(hass):
    hass.states.async_set("sensor.wz_feuchte", "63.5")
    entry, calls = await _setup(hass, {"rooms": [{**OPTS["rooms"][0], "feuchte_sensor": "sensor.wz_feuchte"}]})
    await hass.services.async_call(DOMAIN, "heizplan_setzen", {"entity_id": "climate.ares_wohnzimmer", "plan": PLAN},
                                   blocking=True)
    await hass.async_block_till_done()
    assert hass.states.get("climate.ares_wohnzimmer").attributes["current_humidity"] == 63.5


async def test_komfort_zuschlag_auf_heiztabelle(hass):
    entry, calls = await _setup(hass)
    await hass.services.async_call(DOMAIN, "heizplan_setzen", {"entity_id": "climate.ares_wohnzimmer", "plan": PLAN},
                                   blocking=True)
    b = hass.data[DOMAIN][entry.entry_id]
    from homeassistant.util import dt as dt_util
    frei = b._frei(dt_util.now())
    await hass.services.async_call(DOMAIN, "komfort_setzen", {"raum": "wohnzimmer", "frei": frei, "von": 0, "bis": 24,
                                                              "zuschlag": -1}, blocking=True)
    await hass.services.async_call("climate", "set_preset_mode", {"entity_id": "climate.ares_wohnzimmer", "preset_mode": "none"},
                                   blocking=True)
    await hass.async_block_till_done()
    st = hass.states.get("climate.ares_wohnzimmer")
    assert st.attributes["temperature"] == 20 and "Komfort -1,0" in st.attributes["plan"]


async def _regler_mit_plan(hass):
    from homeassistant.helpers.entity_component import DATA_INSTANCES

    entry, calls = await _setup(hass)
    await hass.services.async_call(DOMAIN, "heizplan_setzen", {"entity_id": "climate.ares_wohnzimmer", "plan": PLAN},
                                   blocking=True)
    eid = hass.data[DOMAIN + "_regler"]["wohnzimmer"]
    return hass.data[DATA_INSTANCES]["climate"].get_entity(eid), calls


def _trv(hass, t):
    hass.states.async_set("climate.wz_links", "heat", {"temperature": t, "current_temperature": 20, "min_temp": 5, "max_temp": 30})


async def test_fenster_auf_temperatur_ist_keine_handaenderung(hass):
    """Das Thermostat senkt bei offenem Fenster selbst auf 9 °C ab: kein „von Hand“, kein Dauerfunken."""
    import time as _t

    reg, calls = await _regler_mit_plan(hass)
    reg.trv_stand["climate.wz_links"].update(ziel=30.0, ts=_t.time() - 300, pct=100)
    _trv(hass, 9)
    hass.states.async_set("binary_sensor.wz_f1", "on")
    calls.clear()
    for _ in range(4):
        await reg._zyklus(sofort=True)
    await hass.async_block_till_done()
    assert "hand" not in reg.daten and reg._soll == 21
    assert not [c for c in calls if c.data["entity_id"] == "climate.wz_links"]
    # Fenster zu und Pause vorbei: ARES heizt wieder
    hass.states.async_set("binary_sensor.wz_f1", "off")
    await reg._zyklus(sofort=True)
    reg.fenster_zu_seit = _t.time() - 300
    calls.clear()
    await reg._zyklus(sofort=True)
    await hass.async_block_till_done()
    assert "hand" not in reg.daten and reg._soll == 21
    assert [c for c in calls if c.data["entity_id"] == "climate.wz_links" and c.data["temperature"] == 30]


async def test_thermostat_schneller_als_fensterkontakt(hass):
    import time as _t

    reg, _ = await _regler_mit_plan(hass)
    reg.trv_stand["climate.wz_links"].update(ziel=30.0, ts=_t.time() - 300, pct=100)
    _trv(hass, 9)
    await reg._zyklus(sofort=True)
    assert reg.daten["hand"]["t"] == 9
    hass.states.async_set("binary_sensor.wz_f1", "on")
    await reg._zyklus(sofort=True)
    assert "hand" not in reg.daten and reg._soll == 21


async def test_echte_handaenderung_gilt_weiter(hass):
    import time as _t

    reg, _ = await _regler_mit_plan(hass)
    reg.trv_stand["climate.wz_links"].update(ziel=30.0, ts=_t.time() - 300, pct=100)
    _trv(hass, 18)
    await reg._zyklus(sofort=True)
    await hass.async_block_till_done()
    assert reg.daten["hand"]["t"] == 18
    # am Dashboard verstellt und danach gelüftet: bleibt
    await reg.async_set_temperature(temperature=19)
    hass.states.async_set("binary_sensor.wz_f1", "on")
    await reg._zyklus(sofort=True)
    assert reg.daten["hand"]["t"] == 19
