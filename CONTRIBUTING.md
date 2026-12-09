# Contributing / Mitmachen

Thanks for helping improve ARES Smart Home! / Danke, dass du ARES besser machen willst!

## Development / Entwicklung

```bash
pip install pytest-homeassistant-custom-component
pytest
```

- Learning logic lives in `custom_components/ares_smart_home/engine/` and has no Home Assistant dependency, so it can be unit-tested.
- The dashboard card is a single file without build step: `custom_components/ares_smart_home/www/ares-card.js`.
- UI texts go into `translations/de.json` and `translations/en.json` (and `strings.json`).
- Please add a test for new learning rules and an entry in `CHANGELOG.md`.

## Principles / Grundsätze

1. ARES never changes anything without the user's approval.
2. Everything stays local.
3. Every setting has a sensible default.
