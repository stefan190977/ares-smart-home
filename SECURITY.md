# Security / Sicherheit

## How ARES protects your home / Wie ARES dein Zuhause schützt

| | |
|---|---|
| ✋ **Approval first** | ARES never acts on its own ideas. Only rules you approved are executed. |
| ⏸ **Pause switch** | `switch.ares_smart_home_automatik` stops every action immediately – ARES keeps learning and suggesting. |
| 🌡 **Temperature limits** | ARES never sets a thermostat below/above your limits (default 12–25 °C) and always respects the thermostat's own min/max. |
| 🛑 **Emergency brake** | More than 30 actions in 10 minutes (adjustable) → ARES pauses itself, logs it and shows a notification. |
| 🎯 **Single action path** | Every action goes through one checked function – there is no second way to switch anything. |
| 🧠 **Learns only from people** | Changes made by automations or by ARES itself are ignored, so ARES can't teach itself nonsense. |
| 🔒 **Local only** | No cloud, no account, no outgoing connections, no telemetry, no third-party Python packages. |
| 🕵️ **Anonymised diagnostics** | The diagnostics download removes names, people and texts. |
| 🖼 **Safe card** | All values are escaped before display; the background image only accepts `/local/…` or `http(s)` paths. |
| ✅ **Automatic checks** | Every change is tested (hassfest, HACS, unit tests) and scanned with GitHub CodeQL. |

## Reporting a vulnerability / Sicherheitslücke melden

Please **do not** open a public issue. Use GitHub's private reporting instead:
**Security → Report a vulnerability** in this repository.
Bitte **kein** öffentliches Issue – nutze die private Meldung unter **Security → Report a vulnerability**.

You'll get an answer within a few days. Supported version: the latest release.
