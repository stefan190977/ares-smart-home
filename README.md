# ARES Smart Home

**ARES lernt dein Zuhause kennen**: wie schnell deine Räume warm werden, wann du es lieber wärmer hast, wann beim Holzkessel nachgelegt werden muss und welches Licht ihr beim Heimkommen einschaltet. Daraus macht ARES **Vorschläge**, und **nichts wird übernommen, ohne dass du zustimmst**.

> Status: frühe Testversion (0.2.0), noch nicht für den Alltag gedacht.

## Was ARES lernt

| Modul | Was es lernt | Was du davon hast |
|---|---|---|
| **Heizung** | Aufheiz- und Auskühlrate je Raum | „Wohnzimmer warm in 25 Minuten“ |
| **Komfort** | Deine Handänderungen am Thermostat (Werktag/frei, 2-Stunden-Fenster) | Nach 3 gleichen Korrekturen: Vorschlag „werktags 06–08 Uhr +1 °C“ |
| **Holzkessel** (optional) | Bei welcher Kessel-/Vorlauftemperatur nachgelegt wird, wie lange eine Ladung reicht | „Holz reicht noch ca. 2 h 30“ |
| **Licht** | Welche Lichter beim Heimkommen im Dunkeln eingeschaltet werden, welche Lichter immer zur gleichen Uhrzeit angehen | „Wenn Elina heimkommt: Flurlicht einschalten?“ |
| **Anwesenheit** | Typische Heimkommzeiten je Person, welches Licht zuerst angeht | Übersicht „Wer ist zu Hause“ |

## Installation (HACS)

1. HACS → ⋮ → **Benutzerdefinierte Repositories** → `https://github.com/stefan190977/ares-smart-home`, Typ **Integration**
2. **ARES Smart Home** installieren und Home Assistant neu starten
3. Einstellungen → Geräte & Dienste → **Integration hinzufügen** → *ARES Smart Home*
4. Danach bei der Integration auf **Konfigurieren**: Räume, Holzkessel, Personen und Lichter auswählen

Voraussetzungen: Home Assistant 2024.6 oder neuer. Für Licht und Anwesenheit braucht es Personen (`person.*`) mit Gerätetracker (Handy-App oder WLAN/Router).

## Sensoren

| Sensor | Inhalt |
|---|---|
| `sensor.ares_smart_home_status` | Lernt / wartet auf Freigabe |
| `sensor.ares_smart_home_vorschlaege` | Anzahl offener Vorschläge, Liste, Verlauf, aktive Licht-Regeln |
| `sensor.ares_smart_home_raum_<raum>` | „Warm in … Minuten“, gelernte Werte, Komfort-Zuschläge |
| `sensor.ares_smart_home_holz` | Holz-Status, Restzeit, Nachlege-Grenzen |
| `sensor.ares_smart_home_anwesenheit` | Wer ist zu Hause, typische Heimkommzeiten |

## Vorschläge freigeben

```yaml
action: ares_smart_home.freigabe
data:
  id: "licht|person.elina|light.flur"   # oder "alle"
  ok: true                               # false = ablehnen
```

## ARES-Karte

Die Karte wird mit der Integration automatisch mitgeliefert, du brauchst keine weiteren HACS-Karten. Im Dashboard: **Karte hinzufügen → „ARES Smart Home“**.

```yaml
type: custom:ares-card
ansicht: alles        # alles | vorschlaege | raeume | holz | licht | anlage
stil: champagner      # champagner | ha (Farben deines Themes)
```

Vorschläge lassen sich direkt auf der Karte freigeben oder ablehnen.

### Heizungsanlage als animiertes Schema

Stell dir deine Anlage aus Bausteinen zusammen. Flammen, Pumpen und Wasserfluss bewegen sich, solange die Anlage läuft:

```yaml
type: custom:ares-card
ansicht: anlage
anlage:
  - typ: holzkessel
    temperatur: sensor.kessel_temperatur
  - typ: laddomat
  - typ: gastherme
    laeuft: binary_sensor.gastherme_brenner   # optional
  - typ: pumpe
    temperatur: sensor.vorlauf
  - typ: heizkoerper
  - typ: warmwasser
    temperatur: sensor.warmwasser
```

Bausteine: `holzkessel`, `gastherme`, `waermepumpe`, `laddomat`, `pumpe`, `puffer`, `heizkoerper`, `fussboden`, `warmwasser`.

## Datenschutz

Alles bleibt lokal in deinem Home Assistant (`.storage/ares_smart_home.*`). Es werden keine Daten verschickt.
