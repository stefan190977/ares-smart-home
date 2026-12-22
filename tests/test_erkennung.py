"""Tests für die automatische Erkennung."""
from homeassistant.helpers import area_registry as ar
from homeassistant.helpers import entity_registry as er

from custom_components.ares_smart_home.erkennung import async_erkennen, klassifiziere, zusammenfassung


def test_klassifiziere():
    assert klassifiziere("climate.wz", None, None) == "thermostat"
    assert klassifiziere("binary_sensor.fenster_kueche", "window", None) == "fenster"
    assert klassifiziere("binary_sensor.haustuer", "door", None) == "tuer"
    assert klassifiziere("binary_sensor.kontakt", "opening", None, "Terrassentür") == "tuer"
    assert klassifiziere("binary_sensor.kontakt", "opening", None, "Bad") == "fenster"
    assert klassifiziere("binary_sensor.flur_pir", "motion", None) == "bewegung"
    assert klassifiziere("sensor.aussentemperatur", "temperature", "°C") == "aussen"
    assert klassifiziere("sensor.holzkessel", "temperature", "°C") == "kessel"
    assert klassifiziere("sensor.vorlauf_temp", "temperature", "°C") == "vorlauf"
    assert klassifiziere("sensor.wz_temp", "temperature", "°C") == "temperatur"
    assert klassifiziere("sensor.wz_valve_position", None, "%") == "ventil"
    assert klassifiziere("switch.licht_garten", None, None) == "licht"
    assert klassifiziere("switch.pumpe", None, None) is None
    assert klassifiziere("sensor.strom", "power", "W") is None


async def test_erkennen(hass):
    area = ar.async_get(hass).async_create("Wohnzimmer")
    reg = er.async_get(hass)
    for eid, dc, unit in (("climate.wz", None, None), ("sensor.wz_temp", "temperature", "°C"),
                          ("binary_sensor.wz_fenster", "window", None), ("sensor.aussen", "temperature", "°C")):
        d, o = eid.split(".")
        e = reg.async_get_or_create(d, "test", o, suggested_object_id=o)
        if eid != "sensor.aussen":
            reg.async_update_entity(e.entity_id, area_id=area.id)
        attrs = {"device_class": dc} if dc else {}
        if unit:
            attrs["unit_of_measurement"] = unit
        hass.states.async_set(eid, "20", attrs)
    hass.states.async_set("person.papa", "home", {"device_trackers": ["device_tracker.papa_handy"]})
    hass.states.async_set("person.mqtt_user", "unknown", {"device_trackers": []})
    hass.states.async_set("light.flur", "off")
    erg = await async_erkennen(hass)
    v = erg["vorschlag"]
    assert v["rooms"] == [{"id": "wohnzimmer", "name": "Wohnzimmer", "climate": "climate.wz",
                           "temperature_sensor": "sensor.wz_temp", "window_sensor": "binary_sensor.wz_fenster"}]
    assert v["outdoor_sensor"] == "sensor.aussen"
    assert v["persons"] == ["person.papa"] and v["lights"] == ["light.flur"]
    text = zusammenfassung(erg)
    assert "1 Räume mit Thermostat" in text and "Wohnzimmer" in text


async def test_erkennen_aufgeraeumt(hass):
    """Browser-Mod-Lichter, Soll-Werte (number) und Laddomat-Fühler werden nicht falsch zugeordnet."""
    from homeassistant.helpers import entity_registry as er

    from custom_components.ares_smart_home.erkennung import async_erkennen

    reg = er.async_get(hass)
    reg.async_get_or_create("light", "browser_mod", "tablet", suggested_object_id="browser_mod_tablet")
    hass.states.async_set("light.browser_mod_tablet", "on")
    hass.states.async_set("number.bad_soll", "20", {"unit_of_measurement": "°C"})
    hass.states.async_set("sensor.laddomat_vom_kessel", "60", {"unit_of_measurement": "°C", "device_class": "temperature"})
    hass.states.async_set("sensor.holzkessel_temperatur", "70", {"unit_of_measurement": "°C", "device_class": "temperature"})
    v = (await async_erkennen(hass))["vorschlag"]
    assert "light.browser_mod_tablet" not in v.get("lights", [])
    assert v.get("boiler_sensor") == "sensor.holzkessel_temperatur"


async def test_erkennen_zusammenlegen(hass):
    """Heizkörper + Wandthermostat im selben Bereich = ein Raum; Better Thermostat ohne Bereich fällt weg."""
    from homeassistant.helpers import area_registry as ar, entity_registry as er

    from custom_components.ares_smart_home.erkennung import async_erkennen

    bad = ar.async_get(hass).async_create("Badezimmer")
    reg = er.async_get(hass)
    for uid, obj, area in (("trv", "bad_trv", bad.id), ("wand", "bad_wand", bad.id)):
        reg.async_get_or_create("climate", "homematicip_local", uid, suggested_object_id=obj)
        reg.async_update_entity(f"climate.{obj}", area_id=area)
    reg.async_get_or_create("climate", "better_thermostat", "bt", suggested_object_id="badezimmer_better_thermostat")
    hass.states.async_set("climate.bad_trv", "heat", {"hvac_action": "idle", "temperature": 20})
    hass.states.async_set("climate.bad_wand", "heat", {"temperature": 20})
    hass.states.async_set("climate.badezimmer_better_thermostat", "heat", {"hvac_action": "idle", "friendly_name": "Badezimmer Better Thermostat"})
    v = (await async_erkennen(hass))["vorschlag"]
    assert len(v["rooms"]) == 1
    r = v["rooms"][0]
    assert r["name"] == "Badezimmer" and r["climate"] == "climate.bad_trv" and r["weitere_thermostate"] == ["climate.bad_wand"]


def test_taupunkt_ist_kein_raumfuehler_und_feuchte_erkannt():
    from custom_components.ares_smart_home.erkennung import klassifiziere
    assert klassifiziere("sensor.bad_taupunkt", "temperature", "°C", "Bad Taupunkt") is None
    assert klassifiziere("sensor.bad_luftfeuchtigkeit", "humidity", "%", "Bad Luftfeuchtigkeit") == "feuchte"
    assert klassifiziere("sensor.bad_temperatur", "temperature", "°C", "Bad Temperatur") == "temperatur"


def test_relais_als_licht():
    from custom_components.ares_smart_home.erkennung import klassifiziere
    assert klassifiziere("switch.shelly1pm_abc", None, None, "Garten Shelly Shelly 1PM Gen4") == "licht"
    assert klassifiziere("switch.keller", None, None, "Kellerlich eingang SONOFF one-channel wall switch") == "licht"
    assert klassifiziere("switch.steckdose", None, None, "Wohnzimmer Steckdose Tuya Smart plug") is None
    assert klassifiziere("switch.l1", None, None, "Heizungsventilator HOBEIAN 2 gang switch") is None
