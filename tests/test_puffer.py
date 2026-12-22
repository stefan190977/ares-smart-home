"""Pufferspeicher, Abbrand und „nachlegen um“."""
from custom_components.ares_smart_home.engine import puffer as PF


def test_mittel_ladung_energie():
    m = PF.mittel([56.75, 41.5, 34.6])
    assert m == 44.3
    assert PF.ladung(m, 40, 75) == 12
    assert PF.ladung(80, 40, 75) == 100 and PF.ladung(30, 40, 75) == 0
    assert PF.energie_kwh(None, m, 40) is None
    assert PF.energie_kwh(1000, 60, 40) == 23.3   # 1000 l · 20 K · 1,163 Wh


def test_abbrand_mit_schaltabstand():
    assert PF.abbrand(24, 0, False) is False
    assert PF.abbrand(60, 40, False) is True       # steigt schnell → brennt
    assert PF.abbrand(60, 0, True) is True         # bleibt an
    assert PF.abbrand(50, -5, True) is False       # kalt und fällt → aus
    assert PF.abbrand(None, None, True) is True    # Fühler weg: Zustand bleibt


def test_entladung_lernen_und_zeit():
    tab = {}
    PF.entladung_lernen(tab, 5.3, 1.0)
    PF.entladung_lernen(tab, 6.1, 2.0)
    assert tab["6"]["n"] == 2 and 1.0 < tab["6"]["k_h"] < 2.0
    assert PF.entladung_fuer(tab, 4.0) == tab["6"]["k_h"]
    assert PF.entladung_fuer(tab, -10) is None
    assert PF.zeit_bis(52.5, 55.8, 1.0) == 0.0
    assert PF.zeit_bis(60, 55, 1.0) == 5.0
    assert PF.zeit_bis(60, 55, 0) is None


def test_entladung_aus_verlauf():
    oben = [(i * 300.0, 70 - i * 0.1) for i in range(120)]   # 1,2 K/h
    abgas = [(i * 300.0, 25.0) for i in range(120)]
    aussen = [(i * 300.0, 5.0) for i in range(120)]
    tab = PF.entladung_aus_verlauf(oben, abgas, aussen)
    assert abs(tab["6"]["k_h"] - 1.2) < 0.05
    # während eines Abbrands wird nichts gelernt
    assert PF.entladung_aus_verlauf(oben, [(t, 120.0) for t, _ in abgas], aussen) == {}


async def test_brain_rechnet_puffer_und_nachlegen(hass):
    from unittest.mock import patch

    from pytest_homeassistant_custom_component.common import MockConfigEntry

    from custom_components.ares_smart_home.const import DOMAIN

    for e, v in {"sensor.kessel": "39.5", "sensor.vl": "60", "sensor.po": "62", "sensor.pm": "50", "sensor.pu": "40",
                 "sensor.aussen": "5", "sensor.abgas": "24"}.items():
        hass.states.async_set(e, v)
    hass.states.async_set("sun.sun", "below_horizon", {"elevation": -10})
    entry = MockConfigEntry(domain=DOMAIN, data={}, options={
        "waermeerzeuger": "holz", "boiler_sensor": "sensor.kessel", "flow_sensor": "sensor.vl", "outdoor_sensor": "sensor.aussen",
        "puffer_oben_sensor": "sensor.po", "puffer_mitte_sensor": "sensor.pm", "puffer_unten_sensor": "sensor.pu",
        "anlage_fuehler": ["sensor.abgas"], "anlage_rollen": {"sensor.abgas": "Abgas"}, "puffer_liter": 1000, "rooms": []})
    entry.add_to_hass(hass)
    with patch("custom_components.ares_smart_home.brain.AresBrain._holz_lernen", return_value=None):
        assert await hass.config_entries.async_setup(entry.entry_id)
        await hass.async_block_till_done()
    b = hass.data[DOMAIN][entry.entry_id]
    b.data["holz"]["aktiv"] = {"k_grenze": 53.2, "v_grenze": 55.8}
    b.data["holz"]["entladung"] = {"6": {"k_h": 1.0, "n": 5}}
    b._holz_bewerten()
    h = b.holz_status
    assert h["puffer_mittel"] == 50.7 and h["puffer_ladung"] == 31 and h["puffer_kwh"] == 12.4
    assert h["abbrand"] is False and h["status"] == "ok"
    assert h["nachlegen_in_min"] == 372          # (62 − 55,8) K / 1 K/h (Puffer oben)
    assert h["text"].startswith("Nachlegen um ca.")
    # Abgas hoch → Abbrand
    hass.states.async_set("sensor.abgas", "140")
    b._holz_bewerten()
    assert b.holz_status["abbrand"] is True and b.holz_status["status"] == "heizt"
    # von Hand gesetzte Grenzen
    hass.states.async_set("sensor.abgas", "24")
    hass.states.async_set("sensor.vl", "50")
    b.data["holz"]["abbrand_an"] = False
    await hass.services.async_call(DOMAIN, "holz_grenzen", {"manuell": True, "kessel": 50, "vorlauf": 45}, blocking=True)
    assert b.holz_status["v_grenze"] == 45 and b.holz_status["grenzen_manuell"] is True
    assert b.holz_status["nachlegen_in_min"] == 1020   # (62 − 45) K / 1 K/h
    # Wissen aus einem älteren System übernehmen
    await hass.services.async_call(DOMAIN, "holz_grenzen", {"manuell": False, "kessel": 53.2, "vorlauf": 55.8,
                                                             "als_gelernt": True, "brenndauer_h": 12.2}, blocking=True)
    await hass.services.async_call(DOMAIN, "holz_grenzen", {"manuell": False}, blocking=True)
    assert b.holz_status["k_grenze"] == 53.2 and b.holz_status["v_grenze"] == 55.8
    assert b.holz_status["brenndauer_h"] == 12.2 and b.holz_status["grenzen_manuell"] is False


async def test_einstellung_ohne_neuladen(hass):
    from unittest.mock import patch

    from pytest_homeassistant_custom_component.common import MockConfigEntry

    from custom_components.ares_smart_home.const import DOMAIN

    entry = MockConfigEntry(domain=DOMAIN, data={}, options={"rooms": []})
    entry.add_to_hass(hass)
    with patch("custom_components.ares_smart_home.brain.AresBrain._holz_lernen", return_value=None):
        assert await hass.config_entries.async_setup(entry.entry_id)
        await hass.async_block_till_done()
    b = hass.data[DOMAIN][entry.entry_id]
    with patch.object(hass.config_entries, "async_reload") as neu_laden:
        await hass.services.async_call(DOMAIN, "einstellung", {"werte": {"reg_vorlauf_voll": 55, "rooms": []}}, blocking=True)
        await hass.async_block_till_done()
        assert not neu_laden.called
    assert entry.options["reg_vorlauf_voll"] == 55
    assert hass.data[DOMAIN][entry.entry_id] is b      # dieselbe Instanz, nichts neu geladen


async def test_abgas_fuehler_weg_haengt_nicht(hass):
    from unittest.mock import patch

    from pytest_homeassistant_custom_component.common import MockConfigEntry

    from custom_components.ares_smart_home.const import DOMAIN

    for e, v in {"sensor.kessel": "50", "sensor.vl": "60", "sensor.po": "62", "sensor.aussen": "5", "sensor.abgas": "unknown"}.items():
        hass.states.async_set(e, v)
    entry = MockConfigEntry(domain=DOMAIN, data={}, options={
        "waermeerzeuger": "holz", "boiler_sensor": "sensor.kessel", "flow_sensor": "sensor.vl", "outdoor_sensor": "sensor.aussen",
        "puffer_oben_sensor": "sensor.po", "anlage_fuehler": ["sensor.abgas"], "anlage_rollen": {"sensor.abgas": "Abgas"}, "rooms": []})
    entry.add_to_hass(hass)
    with patch("custom_components.ares_smart_home.brain.AresBrain._holz_lernen", return_value=None):
        assert await hass.config_entries.async_setup(entry.entry_id)
        await hass.async_block_till_done()
    b = hass.data[DOMAIN][entry.entry_id]
    b.data["holz"]["abbrand_an"] = True
    b.data["holz"]["abgas_weg_seit"] = 0          # Fühler schon lange weg
    b._holz_bewerten()
    assert b.holz_status["abbrand"] is False      # Kessel steigt nicht → kein Abbrand


def test_abbrand_wie_kesselregler_und_ladepumpe():
    # Brennstoffmangel wie im Regler: Abgas 30 min unter 90 °C
    assert PF.abbrand(150, 0, False, mangel=90) is True
    assert PF.abbrand(85, -20, True, mangel=90, unter_seit_min=10) is True    # erst 10 min drunter
    assert PF.abbrand(85, -20, True, mangel=90, unter_seit_min=31) is False   # jetzt aus
    assert PF.abbrand(92, 0, False, mangel=90) is False                      # knapp drüber zündet nicht
    assert PF.ladepumpe(30, 30, 2, False) is True
    assert PF.ladepumpe(29, 30, 2, True) is True
    assert PF.ladepumpe(27.9, 30, 2, True) is False
