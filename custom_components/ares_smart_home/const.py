"""Konstanten für ARES Smart Home."""
DOMAIN = "ares_smart_home"
NAME = "ARES Smart Home"
VERSION = "0.2.1"
STORE_VERSION = 1

# Konfiguration (Optionen)
CONF_ROOMS = "rooms"
CONF_ROOM_ID = "id"
CONF_ROOM_NAME = "name"
CONF_CLIMATE = "climate"
CONF_TEMP = "temperature_sensor"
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

SIGNAL_UPDATE = f"{DOMAIN}_update"

ARRIVAL_WINDOW_MIN = 10   # Lichter, die bis 10 Min. nach Heimkommen eingeschaltet werden
DARK_ELEVATION = 3.0      # Sonne unter 3° = dunkel genug für Licht
