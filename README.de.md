<p align="center">
  <img src="docs/bilder/banner.png" alt="ARES Smart Home" width="100%">
</p>

<p align="center">
  <a href="https://github.com/hacs/integration"><img src="https://img.shields.io/badge/HACS-Custom-41BDF5?style=for-the-badge" alt="HACS Custom"></a>
  <img src="https://img.shields.io/badge/Home%20Assistant-2024.6%2B-18BCF2?style=for-the-badge&logo=homeassistant&logoColor=white" alt="Home Assistant 2024.6+">
  <img src="https://img.shields.io/badge/Version-0.3.0-d4b478?style=for-the-badge" alt="Version 0.3.0">
  <img src="https://img.shields.io/badge/Daten-100%25%20lokal-5a8f3c?style=for-the-badge" alt="100% lokal">
</p>

<p align="center">
  🇬🇧 <a href="README.md">English</a> · 🇩🇪 <b>Deutsch</b>
</p>

<p align="center">
  <b>ARES lernt, wie dein Zuhause funktioniert, und macht dir daraus Vorschläge.</b><br>
  Wie schnell deine Räume warm werden. Wann du es lieber wärmer hast. Wann der Holzkessel nachgelegt werden will.<br>
  Welches Licht beim Heimkommen angeht. <b>Nichts wird übernommen, bevor du zustimmst.</b>
</p>

---

<p align="center">
  <img src="docs/bilder/karte-uebersicht.png" alt="ARES-Karte: Übersicht" width="100%">
</p>

## Inhalt

- [Warum ARES?](#warum-ares)
- [Was ARES lernt](#was-ares-lernt)
- [Die ARES-Karte](#die-ares-karte)
- [Installation](#installation)
- [Einstellungen der Integration](#einstellungen-der-integration)
- [Sensoren & Dienste](#sensoren--dienste)
- [Blueprints](#blueprints)
- [Datenschutz](#datenschutz)
- [Häufige Fragen](#häufige-fragen)

## Warum ARES?

Die meisten Automationen musst du dir selbst ausdenken und von Hand pflegen. ARES geht den umgekehrten Weg: Es **beobachtet still**, erkennt Muster in dem, was du ohnehin tust, und **fragt dich**, ob es das künftig für dich übernehmen soll.

| | |
|---|---|
| 🧠 **Lernt mit** | Aufheizraten, Komfortwünsche, Holzkessel, Licht- und Heimkommzeiten |
| ✋ **Fragt immer zuerst** | Jede Regel ist ein Vorschlag mit Begründung, du gibst frei oder lehnst ab |
| 🎛️ **Alles per Klick** | Räume, Thermostate, Lichter und Personen stellst du in der Oberfläche ein, ohne YAML |
| 🖼️ **Eigene Karte inklusive** | Elegante Dashboard-Karte mit grafischem Editor, keine weiteren HACS-Karten nötig |
| 🔒 **Bleibt zu Hause** | Keine Cloud, kein Konto, keine Telemetrie |

## Was ARES lernt

| Modul | Was ARES beobachtet | Was du davon hast |
|---|---|---|
| 🔥 **Heizung** | Wie schnell jeder Raum aufheizt und auskühlt, abhängig von der Außentemperatur | „Wohnzimmer warm in 25 Minuten“ |
| 🛋️ **Komfort** | Deine Handkorrekturen am Thermostat, getrennt nach Werktag und frei, in Zeitfenstern | Nach wiederholten gleichen Korrekturen: „Werktags 18–20 Uhr +1 °C?“ |
| 🌲 **Holzkessel** *(optional)* | Bei welcher Kessel- und Vorlauftemperatur nachgelegt wird und wie lange eine Ladung reicht | „Holz reicht noch ca. 2 h 30“ und auf Wunsch eine Ansage, wenn es Zeit wird |
| 💡 **Licht** | Welche Lichter nach dem Heimkommen im Dunkeln eingeschaltet werden und welche Lichter immer zur gleichen Uhrzeit angehen | „Wenn das Kind heimkommt: Flur einschalten?“ |
| 🏠 **Anwesenheit** | Typische Heimkommzeiten je Person und welches Licht zuerst angeht | Übersicht „Wer ist zu Hause“ mit gelernten Gewohnheiten |

**So entsteht ein Vorschlag:**

```
  beobachten  ──►  Muster erkennen  ──►  Vorschlag mit Begründung  ──►  du entscheidest
  (still im         (z. B. 4 von 5           „Soll ARES das künftig        ✓ Freigeben
   Hintergrund)      Heimkünften)              automatisch machen?“         ✕ Ablehnen
```

Abgelehnte Vorschläge kommen nicht ständig wieder. Freigegebene Regeln kannst du jederzeit in den Einstellungen oder direkt auf der Karte wieder entfernen.

## Die ARES-Karte

Die Karte wird **mit der Integration mitgeliefert** und automatisch geladen. Im Dashboard: **Karte hinzufügen → „ARES Smart Home“**. Ohne weitere Einstellungen zeigt sie alles an.

### Grafischer Editor

Alles lässt sich per Klick einstellen, aufgeteilt in aufklappbare Bereiche. YAML ist nicht nötig.

<table>
  <tr>
    <td width="45%" valign="top"><img src="docs/bilder/karten-editor.png" alt="Karten-Editor"></td>
    <td width="55%" valign="top">

| Bereich | Einstellungen |
|---|---|
| ⚙️ **Allgemein** | Titel, Ansicht, Stil, Spalten (automatisch oder 1–3), Akzentfarbe, kompakt, ohne Hintergrund |
| ▭ **Kopfzeile** | ARES-Logo ein/aus, Zähler ein/aus, **beliebige eigene Werte** wie Außentemperatur, PV-Leistung oder Strompreis |
| ✅ **Vorschläge & Freigabe** | Offene Vorschläge, Knopf „Alle freigeben“, Verlauf und wie viele Einträge |
| 🌡️ **Räume & Heizung** | Alle oder nur ausgewählte Räume, Aufheiz-Trend, Ventilbalken, Lernschritte, Fensterhinweis |
| 🔥 **Holz-Assistent** | Ein/aus, Nachlege-Grenzen und Brenndauer, letzte Nachlegevorgänge |
| 🏠 **Licht & Anwesenheit** | Wer ist zu Hause, Personenfotos, Heimkommzeiten, erstes Licht, freigegebene Licht-Regeln |

</td>
  </tr>
</table>

### Zwei Stile

<table>
  <tr>
    <td width="62%"><img src="docs/bilder/karte-ha-design.png" alt="Karte im Home-Assistant-Design"></td>
    <td width="38%"><img src="docs/bilder/karte-vorschlaege-handy.png" alt="Vorschläge auf dem Handy"></td>
  </tr>
  <tr>
    <td align="center"><sub><b>Stil „Home-Assistant-Design“</b>: übernimmt die Farben deines Themes, hell oder dunkel</sub></td>
    <td align="center"><sub><b>Ansicht „Nur Vorschläge“</b>: ideal fürs Handy</sub></td>
  </tr>
</table>

### YAML (optional)

Wer lieber YAML schreibt, kann alle Optionen auch direkt angeben:

```yaml
type: custom:ares-card
ansicht: alles          # alles | vorschlaege | raeume | holz | licht
stil: champagner        # champagner | ha
spalten: "2"            # auto | 1 | 2 | 3
akzent: amber           # optional, Farbname oder #hex
extra:                  # eigene Werte in der Kopfzeile
  - sensor.aussentemperatur
  - sensor.pv_leistung
raum_auswahl: []        # leer = alle Räume
fotos: true
verlauf_anzahl: 5
```

<details>
<summary><b>Alle Optionen</b></summary>

| Option | Standard | Bedeutung |
|---|---|---|
| `titel` | ARES | Überschrift |
| `ansicht` | `alles` | `alles`, `vorschlaege`, `raeume`, `holz`, `licht` |
| `stil` | `champagner` | `champagner` oder `ha` (Theme-Farben) |
| `spalten` | `auto` | `auto`, `1`, `2`, `3` |
| `akzent` | – | Akzentfarbe, z. B. `amber`, `teal` oder `#e3c98f` |
| `kompakt` | `false` | Weniger Abstand |
| `transparent` | `false` | Ohne Hintergrund und Rahmen |
| `kopf` | `true` | Kopfzeile mit Logo |
| `kopf_zahlen` | `true` | Lernschritte, Räume und Regeln in der Kopfzeile |
| `extra` | `[]` | Eigene Entitäten als Werte in der Kopfzeile |
| `vorschlaege` | `true` | Offene Vorschläge |
| `alle_freigeben` | `true` | Knopf „Alle freigeben“ |
| `verlauf` | `true` | Zuletzt entschieden |
| `verlauf_anzahl` | `5` | Einträge im Verlauf |
| `raeume` | `true` | Räume anzeigen |
| `raum_auswahl` | `[]` | Nur diese Raumsensoren |
| `trend` | `true` | Aufheiz-Trend in K/h |
| `ventil` | `true` | Ventilöffnung als Balken |
| `lernschritte` | `true` | Lernschritte je Raum |
| `fenster` | `true` | Hinweis „Fenster offen“ |
| `holz` | `true` | Holz-Assistent |
| `holz_grenzen` | `true` | Nachlege-Grenzen und Brenndauer |
| `holz_verlauf` | `3` | Letzte Nachlegevorgänge |
| `anwesenheit` | `true` | Wer ist zu Hause |
| `fotos` | `true` | Personenfotos |
| `heimkommen` | `true` | Typische Heimkommzeiten |
| `erstes_licht` | `true` | Welches Licht zuerst angeht |
| `licht_regeln` | `true` | Freigegebene Licht-Regeln |

</details>

## Installation

### Über HACS (empfohlen)

1. **HACS** öffnen → oben rechts **⋮** → **Benutzerdefinierte Repositories**
2. URL `https://github.com/stefan190977/ares-smart-home` eintragen, Typ **Integration**
3. **ARES Smart Home** suchen, herunterladen und Home Assistant **neu starten**
4. **Einstellungen → Geräte & Dienste → Integration hinzufügen → ARES Smart Home**
5. Bei der Integration auf **Konfigurieren** klicken und Räume, Lichter und Personen einrichten

### Manuell

Den Ordner `custom_components/ares_smart_home` in dein `config/custom_components/` kopieren und Home Assistant neu starten.

**Voraussetzungen:** Home Assistant 2024.6 oder neuer, der Recorder (Standard). Für Licht und Anwesenheit brauchst du Personen (`person.*`) mit einem Gerätetracker, etwa die Companion-App oder WLAN/Router.

## Einstellungen der Integration

Was ARES beobachten soll, stellst du hier ein: **Einstellungen → Geräte & Dienste → ARES Smart Home → Konfigurieren**.

<p align="center">
  <img src="docs/bilder/einstellungen.png" alt="Einstellungsmenü" width="90%">
</p>

| Menü | Was du einstellst |
|---|---|
| **Räume & Thermostate** | Räume anlegen, bearbeiten, entfernen. Je Raum: Thermostat, Temperaturfühler, Ventilöffnung, Fensterkontakt, Vorrang-Raum, Lernen an/aus |
| **Heizung & Komfort-Lernen** | Außentemperatur, Arbeitstag-Sensor (Feiertage), nach wie vielen Tagen ein Vorschlag kommt, maximaler Zuschlag, Größe des Zeitfensters |
| **Holzkessel** | Kessel- und Vorlauftemperatur, ab wann der Kessel als „voll“ gilt |
| **Licht & Anwesenheit** | Personen und Lichter, Zeitfenster nach dem Heimkommen, Treffer-Schwelle, feste Uhrzeiten lernen, Toleranz, Dunkelheit über Sonnenstand, nur schalten wenn jemand da ist |
| **Ansagen** | Sprachdienst und Lautsprecher, Ansage bei neuem Vorschlag oder wenn Holz nachgelegt werden muss, Ruhezeit |
| **Freigegebene Licht-Regeln** | Aktive Regeln ansehen und einzeln löschen |
| **Gelerntes zurücksetzen** | Einzelne Bereiche oder alles vergessen, mit Sicherheitsabfrage |

Jede Einstellung hat einen sinnvollen Standardwert. Du kannst ARES also auch einfach laufen lassen.

## Sensoren & Dienste

| Sensor | Inhalt |
|---|---|
| `sensor.ares_smart_home_status` | Lernt / wartet auf Freigabe, Zahl der Lernschritte |
| `sensor.ares_smart_home_vorschlaege` | Anzahl offener Vorschläge, Liste, Verlauf, aktive Licht-Regeln |
| `sensor.ares_smart_home_raum_<raum>` | „Warm in … Minuten“, gelernte Raten, Komfort-Zuschläge |
| `sensor.ares_smart_home_holz` | Holz-Status, Restzeit, Nachlege-Grenzen |
| `sensor.ares_smart_home_anwesenheit` | Wer ist zu Hause, typische Heimkommzeiten, erstes Licht |

Die Sensoren lassen sich in eigenen Automationen und Dashboards nutzen.

```yaml
# Vorschlag freigeben oder ablehnen
action: ares_smart_home.freigabe
data:
  id: "licht|person.kind|light.flur"   # oder "alle"
  ok: true                               # false = ablehnen
```

## Blueprints

Fertige Automationen, mit einem Klick importiert:

| Blueprint | Was er macht | Import |
|---|---|---|
| 📱 **Freigabe am Handy** | Jeder neue Vorschlag kommt als Mitteilung aufs Handy, mit den Knöpfen **Freigeben** und **Ablehnen** | [![Import](https://my.home-assistant.io/badges/blueprint_import.svg)](https://my.home-assistant.io/redirect/blueprint_import/?blueprint_url=https%3A%2F%2Fgithub.com%2Fstefan190977%2Fares-smart-home%2Fblob%2Fmain%2Fblueprints%2Fautomation%2Fares_smart_home%2Ffreigabe_am_handy.yaml) |
| 🔥 **Holz nachlegen melden** | Meldet sich (auf Wunsch auch als Sprachansage), wenn Holz nachgelegt werden muss, mit Ruhezeit | [![Import](https://my.home-assistant.io/badges/blueprint_import.svg)](https://my.home-assistant.io/redirect/blueprint_import/?blueprint_url=https%3A%2F%2Fgithub.com%2Fstefan190977%2Fares-smart-home%2Fblob%2Fmain%2Fblueprints%2Fautomation%2Fares_smart_home%2Fholz_nachlegen.yaml) |

Beide brauchen die Home-Assistant-App auf dem Handy.

## Datenschutz

Alles bleibt **lokal in deinem Home Assistant** (`.storage/ares_smart_home.*`). ARES verschickt keine Daten, braucht kein Konto und nutzt keine Cloud. Die Lerndaten werden aus deinem eigenen Recorder gelesen.

## Häufige Fragen

<details>
<summary><b>Wie lange dauert es, bis ARES etwas gelernt hat?</b></summary>

Aufheizraten sind nach ein bis zwei Heizzyklen sichtbar. Komfort- und Lichtvorschläge kommen, sobald sich ein Muster mehrfach wiederholt hat (Standard: an 3 Tagen bzw. bei 3 von 5 Heimkünften). Die Schwellen stellst du unter **Konfigurieren** ein.
</details>

<details>
<summary><b>Schaltet ARES etwas ohne meine Zustimmung?</b></summary>

Nein. ARES schaltet nur Regeln, die du ausdrücklich freigegeben hast. Alles andere bleibt ein Vorschlag.
</details>

<details>
<summary><b>Brauche ich einen Holzkessel?</b></summary>

Nein, der Holz-Assistent ist optional. Ohne Kesselsensor wird er auf der Karte einfach ausgeblendet.
</details>

<details>
<summary><b>Erkennt ARES, ob ich oder eine Automation das Thermostat verstellt habe?</b></summary>

Ja. ARES lernt nur aus Änderungen, die von Hand gemacht wurden, über die App, das Dashboard oder am Gerät. Eigene Automationen und ARES selbst werden ignoriert.
</details>

<details>
<summary><b>Ich habe mich vertan, kann ich das Gelernte löschen?</b></summary>

Ja, unter **Konfigurieren → Gelerntes zurücksetzen**, einzeln für Heizung, Komfort, Holz, Licht oder alles.
</details>

## Mitmachen

Fehler gefunden oder eine Idee? Gern ein [Issue](https://github.com/stefan190977/ares-smart-home/issues) aufmachen. Pull Requests sind willkommen. Die Tests laufen mit:

```bash
pip install pytest-homeassistant-custom-component
pytest
```

<p align="center">
  <img src="docs/bilder/logo.png" width="72" alt=""><br>
  <sub>ARES Smart Home · lernt mit, fragt zuerst</sub>
</p>
