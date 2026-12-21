/* ARES Smart Home – Lader für die Seitenleiste.
 * Lädt immer die aktuelle Seite (ares-panel-app.js), damit Updates ohne Neustart und ohne Browser-Zwischenspeicher ankommen.
 * „await“: Home Assistant baut die Seite erst, wenn sie fertig geladen ist. */
await import(`/ares_smart_home/ares-panel-app.js?t=${Math.floor(Date.now() / 60000)}`);
