<p align="center">
  <img src="docs/bilder/banner.png" alt="ARES Smart Home" width="100%">
</p>

<p align="center">
  <a href="https://github.com/hacs/integration"><img src="https://img.shields.io/badge/HACS-Custom-41BDF5?style=for-the-badge" alt="HACS Custom"></a>
  <img src="https://img.shields.io/badge/Home%20Assistant-2024.6%2B-18BCF2?style=for-the-badge&logo=homeassistant&logoColor=white" alt="Home Assistant 2024.6+">
  <img src="https://img.shields.io/badge/Version-0.3.0-d4b478?style=for-the-badge" alt="Version 0.3.0">
  <img src="https://img.shields.io/badge/Data-100%25%20local-5a8f3c?style=for-the-badge" alt="100% local">
</p>

<p align="center">
  🇬🇧 <b>English</b> · 🇩🇪 <a href="README.de.md">Deutsch</a>
</p>

<p align="center">
  <b>ARES learns how your home works and turns it into suggestions.</b><br>
  How fast your rooms heat up. When you like it warmer. When the wood boiler needs another load.<br>
  Which lights you switch on when you get home. <b>Nothing is applied until you approve it.</b>
</p>

---

<p align="center">
  <img src="docs/bilder/karte-uebersicht.png" alt="ARES card: overview" width="100%">
</p>

> **Note:** The card and the screenshots are currently in German. The integration's setup and settings dialogs are available in English and German.

## Contents

- [Why ARES?](#why-ares)
- [What ARES learns](#what-ares-learns)
- [The ARES card](#the-ares-card)
- [Installation](#installation)
- [Integration settings](#integration-settings)
- [Sensors & services](#sensors--services)
- [Blueprints](#blueprints)
- [Privacy](#privacy)
- [FAQ](#faq)

## Why ARES?

With most smart homes you have to think up every automation yourself and maintain it by hand. ARES works the other way round: it **quietly observes**, spots patterns in what you already do, and **asks you** whether it should take over from now on.

| | |
|---|---|
| 🧠 **Learns along** | Heat-up rates, comfort preferences, wood boiler, light and arrival times |
| ✋ **Always asks first** | Every rule is a suggestion with a reason. You approve or reject it |
| 🎛️ **Point and click** | Rooms, thermostats, lights and people are set up in the UI, no YAML |
| 🖼️ **Card included** | A polished dashboard card with a visual editor, no extra HACS cards needed |
| 🔒 **Stays at home** | No cloud, no account, no telemetry |

## What ARES learns

| Module | What ARES observes | What you get |
|---|---|---|
| 🔥 **Heating** | How fast each room heats up and cools down, depending on the outdoor temperature | "Living room warm in 25 minutes" |
| 🛋️ **Comfort** | Your manual thermostat changes, split into workdays and days off, in time windows | After repeated identical changes: "Workdays 6–8 pm +1 °C?" |
| 🌲 **Wood boiler** *(optional)* | At which boiler and flow temperature you add wood, and how long one load lasts | "Wood lasts about 2 h 30 more", plus an optional announcement when it's time |
| 💡 **Lights** | Which lights are switched on after arriving home in the dark, and which lights always go on at the same time | "When the kid comes home: turn on the hallway light?" |
| 🏠 **Presence** | Typical arrival times per person and which light goes on first | "Who's home" overview with learned habits |

**How a suggestion is made:**

```
  observe  ──►  detect a pattern  ──►  suggestion with reason  ──►  you decide
  (quietly in    (e.g. 4 of the last     "Should ARES do this          ✓ Approve
   background)    5 arrivals)             automatically?"              ✕ Reject
```

Rejected suggestions don't keep coming back. Approved rules can be removed at any time, in the settings or right on the card.

## The ARES card

The card **ships with the integration** and is loaded automatically. In your dashboard: **Add card → "ARES Smart Home"**. Without any settings it shows everything.

### Visual editor

Everything is configured by clicking, grouped into collapsible sections. No YAML needed.

<table>
  <tr>
    <td width="45%" valign="top"><img src="docs/bilder/karten-editor.png" alt="Card editor"></td>
    <td width="55%" valign="top">

| Section | Settings |
|---|---|
| ⚙️ **General** | Title, view, style, columns (auto or 1–3), accent colour, compact, no background |
| ▭ **Header** | ARES logo on/off, counters on/off, **any extra values** such as outdoor temperature, solar power or energy price |
| ✅ **Suggestions & approval** | Open suggestions, "Approve all" button, history and how many entries |
| 🌡️ **Rooms & heating** | All rooms or only selected ones, heat-up trend, valve bar, learning steps, open-window hint |
| 🔥 **Wood boiler assistant** | On/off, refill thresholds and burn time, latest refills |
| 🏠 **Lights & presence** | Who's home, profile pictures, arrival times, first light, approved light rules |

</td>
  </tr>
</table>

### Two styles

<table>
  <tr>
    <td width="62%"><img src="docs/bilder/karte-ha-design.png" alt="Card in Home Assistant style"></td>
    <td width="38%"><img src="docs/bilder/karte-vorschlaege-handy.png" alt="Suggestions on a phone"></td>
  </tr>
  <tr>
    <td align="center"><sub><b>Style "Home Assistant"</b>: follows your theme colours, light or dark</sub></td>
    <td align="center"><sub><b>View "Suggestions only"</b>: ideal for phones</sub></td>
  </tr>
</table>

### YAML (optional)

If you prefer YAML, every option can be set directly. Option names are German:

```yaml
type: custom:ares-card
ansicht: alles          # view: alles | vorschlaege | raeume | holz | licht
stil: champagner        # style: champagner | ha
spalten: "2"            # columns: auto | 1 | 2 | 3
akzent: amber           # accent colour: colour name or #hex (optional)
extra:                  # extra values in the header
  - sensor.outdoor_temperature
  - sensor.solar_power
raum_auswahl: []        # rooms to show, empty = all
fotos: true             # profile pictures
verlauf_anzahl: 5       # history entries
```

<details>
<summary><b>All options</b></summary>

| Option | Default | Meaning |
|---|---|---|
| `titel` | ARES | Title |
| `ansicht` | `alles` | View: `alles` (everything), `vorschlaege` (suggestions), `raeume` (rooms), `holz` (wood boiler), `licht` (lights & presence) |
| `stil` | `champagner` | `champagner` (dark, gold) or `ha` (theme colours) |
| `spalten` | `auto` | Columns: `auto`, `1`, `2`, `3` |
| `akzent` | – | Accent colour, e.g. `amber`, `teal` or `#e3c98f` |
| `kompakt` | `false` | Less spacing |
| `transparent` | `false` | No background or border |
| `kopf` | `true` | Header with logo |
| `kopf_zahlen` | `true` | Learning steps, rooms and rules in the header |
| `extra` | `[]` | Your own entities shown as values in the header |
| `vorschlaege` | `true` | Open suggestions |
| `alle_freigeben` | `true` | "Approve all" button |
| `verlauf` | `true` | Recently decided |
| `verlauf_anzahl` | `5` | Entries in the history |
| `raeume` | `true` | Show rooms |
| `raum_auswahl` | `[]` | Only these room sensors |
| `trend` | `true` | Heat-up trend in K/h |
| `ventil` | `true` | Valve opening as a bar |
| `lernschritte` | `true` | Learning steps per room |
| `fenster` | `true` | "Window open" hint |
| `holz` | `true` | Wood boiler assistant |
| `holz_grenzen` | `true` | Refill thresholds and burn time |
| `holz_verlauf` | `3` | Latest refills |
| `anwesenheit` | `true` | Who's home |
| `fotos` | `true` | Profile pictures |
| `heimkommen` | `true` | Typical arrival times |
| `erstes_licht` | `true` | Which light goes on first |
| `licht_regeln` | `true` | Approved light rules |

</details>

## Installation

### Via HACS (recommended)

1. Open **HACS** → **⋮** in the top right → **Custom repositories**
2. Add `https://github.com/stefan190977/ares-smart-home` with type **Integration**
3. Search for **ARES Smart Home**, download it and **restart** Home Assistant
4. **Settings → Devices & services → Add integration → ARES Smart Home**
5. Click **Configure** on the integration and set up rooms, lights and people

### Manual

Copy the folder `custom_components/ares_smart_home` into your `config/custom_components/` and restart Home Assistant.

**Requirements:** Home Assistant 2024.6 or newer with the recorder (enabled by default). For lights and presence you need people (`person.*`) with a device tracker, e.g. the Companion app or your Wi-Fi router.

## Integration settings

What ARES should observe is set here: **Settings → Devices & services → ARES Smart Home → Configure**.

<p align="center">
  <img src="docs/bilder/einstellungen.png" alt="Settings menu" width="90%">
</p>

| Menu | What you set |
|---|---|
| **Rooms & thermostats** | Add, edit and remove rooms. Per room: thermostat, temperature sensor, valve opening, window contact, priority room, learning on/off |
| **Heating & comfort learning** | Outdoor temperature, workday sensor (public holidays), after how many days a suggestion appears, maximum offset, size of the time window |
| **Wood boiler** | Boiler and flow temperature, from which temperature the boiler counts as "full" |
| **Lights & presence** | People and lights, time window after arriving, hit threshold, learn fixed times, tolerance, darkness by sun elevation, only switch when someone is home |
| **Announcements** | TTS service and speaker, announce new suggestions or when wood needs adding, quiet hours |
| **Approved light rules** | View active rules and delete them one by one |
| **Reset learned data** | Forget single areas or everything, with a safety confirmation |

Every setting has a sensible default, so you can also just let ARES run.

## Sensors & services

| Sensor | Content |
|---|---|
| `sensor.ares_smart_home_status` | Learning / waiting for approval, number of learning steps |
| `sensor.ares_smart_home_vorschlaege` | Number of open suggestions, list, history, active light rules |
| `sensor.ares_smart_home_raum_<room>` | "Warm in … minutes", learned rates, comfort offsets |
| `sensor.ares_smart_home_holz` | Wood boiler status, time left, refill thresholds |
| `sensor.ares_smart_home_anwesenheit` | Who's home, typical arrival times, first light |

You can use these sensors in your own automations and dashboards.

```yaml
# Approve or reject a suggestion
action: ares_smart_home.freigabe
data:
  id: "licht|person.kid|light.hallway"   # or "alle" (all)
  ok: true                                 # false = reject
```

## Blueprints

Ready-made automations, imported with one click:

| Blueprint | What it does | Import |
|---|---|---|
| 📱 **Approve on your phone** | Every new suggestion arrives as a phone notification with **Approve** and **Reject** buttons | [![Import](https://my.home-assistant.io/badges/blueprint_import.svg)](https://my.home-assistant.io/redirect/blueprint_import/?blueprint_url=https%3A%2F%2Fgithub.com%2Fstefan190977%2Fares-smart-home%2Fblob%2Fmain%2Fblueprints%2Fautomation%2Fares_smart_home%2Ffreigabe_am_handy.yaml) |
| 🔥 **Wood refill reminder** | Notifies you (and optionally announces on a speaker) when wood needs adding, with quiet hours | [![Import](https://my.home-assistant.io/badges/blueprint_import.svg)](https://my.home-assistant.io/redirect/blueprint_import/?blueprint_url=https%3A%2F%2Fgithub.com%2Fstefan190977%2Fares-smart-home%2Fblob%2Fmain%2Fblueprints%2Fautomation%2Fares_smart_home%2Fholz_nachlegen.yaml) |

Both need the Home Assistant Companion app on your phone.

## Privacy

Everything stays **local in your Home Assistant** (`.storage/ares_smart_home.*`). ARES sends no data, needs no account and uses no cloud. Learning data is read from your own recorder.

## FAQ

<details>
<summary><b>How long until ARES has learned something?</b></summary>

Heat-up rates show up after one or two heating cycles. Comfort and light suggestions appear once a pattern has repeated several times (default: on 3 days, or 3 of the last 5 arrivals). You can change the thresholds under **Configure**.
</details>

<details>
<summary><b>Does ARES switch anything without my approval?</b></summary>

No. ARES only runs rules you have explicitly approved. Everything else stays a suggestion.
</details>

<details>
<summary><b>Do I need a wood boiler?</b></summary>

No, the wood boiler assistant is optional. Without a boiler sensor it's simply hidden on the card.
</details>

<details>
<summary><b>Can ARES tell whether I or an automation changed the thermostat?</b></summary>

Yes. ARES only learns from manual changes, made in the app, on a dashboard or on the device itself. Your own automations and ARES itself are ignored.
</details>

<details>
<summary><b>I made a mistake. Can I delete what was learned?</b></summary>

Yes, under **Configure → Reset learned data**, separately for heating, comfort, wood boiler, lights, or everything.
</details>

## Contributing

Found a bug or have an idea? Feel free to open an [issue](https://github.com/stefan190977/ares-smart-home/issues). Pull requests are welcome. Run the tests with:

```bash
pip install pytest-homeassistant-custom-component
pytest
```

<p align="center">
  <img src="docs/bilder/logo.png" width="72" alt=""><br>
  <sub>ARES Smart Home · learns along, asks first</sub>
</p>
