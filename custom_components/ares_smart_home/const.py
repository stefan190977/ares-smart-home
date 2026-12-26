"""Konstanten für ARES Smart Home."""
DOMAIN = "ares_smart_home"
NAME = "ARES Smart Home"
VERSION = "2.0.5"
STORE_VERSION = 1

# Konfiguration (Optionen)
CONF_ROOMS = "rooms"
CONF_ROOM_ID = "id"
CONF_ROOM_NAME = "name"
CONF_CLIMATE = "climate"
CONF_TEMP = "temperature_sensor"
CONF_FEUCHTE = "feuchte_sensor"        # Luftfeuchte im Raum (für Anzeigen und Lüften-Ansagen)
CONF_VALVE = "valve_sensor"
CONF_WINDOW = "window_sensor"

CONF_OUTDOOR = "outdoor_sensor"
CONF_FLOW = "flow_sensor"            # Vorlauf
CONF_BOILER = "boiler_sensor"        # Holzkessel
CONF_WORKDAY = "workday_sensor"

CONF_PERSONS = "persons"
CONF_LIGHTS = "lights"
CONF_LIGHT_AUTO = "light_automation"  # freigegebene Licht-Regeln ausführen

CONF_NOTIFY_TTS = "tts_entity"
CONF_NOTIFY_PLAYER = "media_player"

# Ereignisse
EVENT_PROPOSAL = f"{DOMAIN}_vorschlag"
EVENT_LEARNED = f"{DOMAIN}_gelernt"
EVENT_FENSTER = f"{DOMAIN}_fenster"
EVENT_URLAUB = f"{DOMAIN}_urlaub"
EVENT_BERICHT = f"{DOMAIN}_wochenbericht"
EVENT_TAKTEN = f"{DOMAIN}_takten"
EVENT_SCHUTZ = f"{DOMAIN}_schutz"

SIGNAL_UPDATE = f"{DOMAIN}_update"

# Raumregelung (ab 1.1): ARES regelt den Raum selbst – mehrere Thermostate, Fühler und Fenster je Raum
CONF_REGELT = "ares_regelt"                  # True = ARES regelt diesen Raum (eigenes Thermostat „ARES <Raum>“)
CONF_MEHR_THERMOSTATE = "weitere_thermostate"
CONF_MEHR_FUEHLER = "weitere_fuehler"
CONF_MISCHUNG = "fuehler_mischung"           # mittel | min | max | raum | zusatz
CONF_HYST_OBEN = "schaltabstand_oben"        # K über Soll bis Aus (leer = allgemeiner Schaltabstand)
CONF_HYST_UNTEN = "schaltabstand_unten"      # K unter Soll bis An (leer = allgemeiner Schaltabstand)
CONF_MEHR_FENSTER = "weitere_fenster"
CONF_VENTIL_VORGABE = "ventil_vorgabe"       # number-Entitäten (Ventilöffnung in %), z. B. Sonoff TRVZB
CONF_EXT_TEMP = "externe_temperatur"         # number-Entitäten: Raumtemperatur ans Thermostat melden
CONF_PUFFER_OBEN = "puffer_oben_sensor"
CONF_PUFFER_MITTE = "puffer_mitte_sensor"
CONF_MEHR_FUEHLER_ANLAGE = "anlage_fuehler"  # beliebig viele weitere Fühler der Anlage (nur Anzeige)
OPT_FRUEHER = "frueher_starten"              # Heizzeit so früh starten, dass es pünktlich warm ist
OPT_REG_PREFIX = "reg_"                      # Regel-Einstellungen: reg_hysterese, reg_vorlauf_voll, …
SIGNAL_HEIZPLAN = f"{DOMAIN}_heizplan"
EVENT_HEIZPLAN = f"{DOMAIN}_heizplan_geaendert"

ARRIVAL_WINDOW_MIN = 10   # Lichter, die bis 10 Min. nach Heimkommen eingeschaltet werden
DARK_ELEVATION = 3.0      # Sonne unter 3° = dunkel genug für Licht

# Einstellbare Werte (Optionen) mit Standardwerten
OPT_ROOM_PRIORITY = "vorrang"
OPT_ROOM_LEARN = "lernen"
OPT_KOMFORT_AN = "komfort_an"
OPT_KOMFORT_TAGE = "komfort_tage"
OPT_KOMFORT_MAX = "komfort_max"
OPT_KOMFORT_BLOCK = "komfort_block_h"
OPT_HOLZ_VOLL = "holz_kessel_voll"
OPT_SCHUTZ_FUEHLER = "kesselschutz_fuehler"  # Fühler für den Kesselschutz (z. B. derselbe wie in der CCU)
OPT_LICHT_AN = "licht_lernen"
OPT_LICHT_FENSTER = "licht_heimkommen_min"
OPT_LICHT_TREFFER = "licht_treffer"
OPT_ZEIT_AN = "zeit_lernen"
OPT_ZEIT_TAGE = "zeit_tage"
OPT_ZEIT_TOL = "zeit_toleranz"
OPT_DUNKEL = "dunkel_sonne"
OPT_NUR_JEMAND = "nur_wenn_jemand_da"
OPT_TTS = "tts_entity"
OPT_PLAYER = "media_player"
OPT_ANSAGE_VORSCHLAG = "ansage_vorschlag"
OPT_ANSAGE_HOLZ = "ansage_holz"
OPT_VORSCHLAG_PAUSE_H = "vorschlag_pause_h"  # so lange fragt ARES nach einer Entscheidung nicht erneut dasselbe
OPT_RUHE_VON = "ruhe_von"
OPT_RUHE_BIS = "ruhe_bis"
OPT_VORHEIZEN_AN = "vorheizen_lernen"
OPT_VORHEIZ_ZIEL = "vorheizen_ziel"
OPT_FENSTER_AN = "fenster_erkennen"
OPT_FENSTER_ABFALL = "fenster_abfall"
OPT_URLAUB_STD = "urlaub_ab_stunden"
OPT_SIMULIEREN = "anwesenheit_simulieren"
OPT_BERICHT_AN = "wochenbericht"
OPT_BERICHT_ZEIT = "wochenbericht_zeit"
OPT_ERZEUGER = "waermeerzeuger"          # holz | puffer | waermepumpe | kessel | keiner
CONF_PUFFER_UNTEN = "puffer_unten_sensor"
CONF_ERZEUGER_LAEUFT = "erzeuger_laeuft"  # Leistungssensor (W) oder an/aus-Entität
OPT_PUFFER_MIN = "puffer_min"
OPT_LEISTUNG_AN = "erzeuger_an_ab_watt"
OPT_TAKT_STARTS = "takt_starts_pro_stunde"
OPT_SPRACHE = "sprache"                   # auto | de | en
OPT_T_MIN = "temperatur_min"
OPT_T_MAX = "temperatur_max"
OPT_MAX_AKTIONEN = "max_aktionen_10min"

# Energie (PV, Akku, Netz)
CONF_PV_LEISTUNG = "pv_leistung"                 # Solarleistung (W), auch mehrere
CONF_AKKU_SOC = "akku_soc"                       # Ladestand (%), je Akku ein Sensor
CONF_AKKU_LADEN = "akku_laden"                   # Ladeleistung (W)
CONF_AKKU_ENTLADEN = "akku_entladen"             # Entladeleistung (W)
CONF_WR_LEISTUNG = "wechselrichter_leistung"     # Wechselrichter → Haus (W)
CONF_NETZ = "netz_leistung"                      # Netz (W): + Bezug, − Einspeisung
CONF_WR_HEUTE = "wechselrichter_heute"           # Wechselrichter heute (kWh)
CONF_EINSPEISUNG_HEUTE = "einspeisung_heute"     # Einspeisung heute (kWh)
OPT_AKKU_KWH = "akku_kapazitaet"
OPT_AKKU_MIN = "akku_min_soc"
OPT_AKKU_MAXW = "akku_max_watt"
OPT_PREIS = "strompreis"
OPT_NETZ_AB = "netz_ab_watt"

DEFAULTS = {
    OPT_KOMFORT_AN: True, OPT_KOMFORT_TAGE: 3, OPT_KOMFORT_MAX: 2.0, OPT_KOMFORT_BLOCK: 2,
    OPT_HOLZ_VOLL: 72.0,
    OPT_LICHT_AN: True, OPT_LICHT_FENSTER: 10, OPT_LICHT_TREFFER: 3,
    OPT_ZEIT_AN: True, OPT_ZEIT_TAGE: 4, OPT_ZEIT_TOL: 30,
    OPT_DUNKEL: 3.0, OPT_NUR_JEMAND: True,
    OPT_VORSCHLAG_PAUSE_H: 24, OPT_ANSAGE_VORSCHLAG: False, OPT_ANSAGE_HOLZ: False, OPT_RUHE_VON: "22:00:00", OPT_RUHE_BIS: "07:00:00",
    OPT_VORHEIZEN_AN: True, OPT_VORHEIZ_ZIEL: 21.0,
    OPT_FENSTER_AN: True, OPT_FENSTER_ABFALL: 0.6,
    OPT_URLAUB_STD: 24, OPT_SIMULIEREN: False,
    OPT_BERICHT_AN: True, OPT_BERICHT_ZEIT: "18:00:00",
    OPT_ERZEUGER: "holz", OPT_PUFFER_MIN: 40.0, OPT_LEISTUNG_AN: 300, OPT_TAKT_STARTS: 4,
    OPT_SPRACHE: "auto", OPT_T_MIN: 12.0, OPT_T_MAX: 25.0, OPT_MAX_AKTIONEN: 30,
    OPT_FRUEHER: True,
    OPT_AKKU_KWH: 0.0, OPT_AKKU_MIN: 10, OPT_AKKU_MAXW: 800, OPT_PREIS: 0.32, OPT_NETZ_AB: 40,
}
