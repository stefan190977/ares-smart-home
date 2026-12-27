/* ARES Smart Home – Heiztabelle / heating schedule card
 * Räume links, rechts die Heiztabelle des gewählten Raums: Wochenprogramme, bis zu 8 Heizzeiten pro Tag,
 * Tagesbalken, „wie am Vortag“, übrige Zeit, Ferien, Nur heute, Automatik/Manuell/Boost/Aus.
 * type: custom:ares-heizplan-card   (optional: entity: climate.ares_wohnzimmer, kompakt: true)
 */
(() => {
const VER = "1.1.0-beta.1";
const TAGE = { de: ["Mo", "Di", "Mi", "Do", "Fr", "Sa", "So"], en: ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"] };
const T = {
  de: { raeume: "Räume", keine: "Noch kein Raum wird von ARES geregelt. In der Integration bei einem Raum „ARES regelt diesen Raum“ einschalten.",
    auto: "Automatik", manuell: "Manuell", boost: "Boost", aus: "Aus", programme: "Wochenprogramme", aktiv: "aktiv",
    neu: "+ Programm", heizzeit: "+ Heizzeit", frei_von: "von 8 frei", tabelle: "Heiztabelle", uebrig: "Übrige Zeit",
    wie_vortag: "wie am Vortag", ferien: "Ferien fürs ganze Haus", laeuft: "Läuft gerade", nur_heute: "Nur heute", bis: "bis", setzen: "Setzen", beenden: "Beenden",
    loeschen: "Löschen", fertig: "Fertig", wirklich: "Wirklich löschen?", nicht_gespeichert: "Änderungen noch nicht gespeichert", erst_speichern: "Bitte erst speichern oder verwerfen", verwerfen: "Verwerfen", speichern: "Speichern", fehler: "Nicht gespeichert", von: "von", bis: "bis", temperatur: "Temperatur", schaltzeit: "Schaltzeit", kopieren: "Tag kopieren auf:", alle_tage: "alle Tage", kopieren_los: "Kopieren", umschalten: "Gilt", name: "Name", prog_weg: "Programm löschen",
    wann: { immer: "immer", werktags: "werktags (Mo–Fr, ohne Ferien)", frei: "frei (Wochenende, Feiertag, Ferien)", ferien: "in den Ferien", urlaub: "wenn alle weg sind", manuell: "nur von Hand" },
    heizt: "heizt", ruht: "erreicht", fenster: "Fenster offen", gespeichert: "gespeichert", uhr: "Uhr", soll: "Soll",
    test: "Test", test_was: "Was macht der Testmodus?", test_alle: "Der Testmodus ist für alle Räume an (Heizung → Testmodus).",
    test_hilfe: "Im Testmodus rechnet ARES in diesem Raum ganz normal mit der Heiztabelle mit, schaltet aber nichts: Das Thermostat bleibt, wie es ist. Unter Heizung → Testmodus siehst du, was ARES gemacht hätte. Nur der Kesselschutz (alle Heizkörper auf) schaltet trotzdem. Zum Beenden „Test“ noch einmal antippen.",
    test_an: "Testmodus an: ARES rechnet nur mit und schaltet in diesem Raum nichts." },
  en: { raeume: "Rooms", keine: "No room is controlled by ARES yet. In the integration, switch on “ARES controls this room” for a room.",
    auto: "Auto", manuell: "Manual", boost: "Boost", aus: "Off", programme: "Weekly programs", aktiv: "active",
    neu: "+ Program", heizzeit: "+ Heating time", frei_von: "of 8 free", tabelle: "Heating schedule", uebrig: "Rest of the time",
    wie_vortag: "same as the day before", ferien: "Holidays for the whole house", laeuft: "Running now", nur_heute: "Only today", bis: "until", setzen: "Set", beenden: "End",
    loeschen: "Delete", fertig: "Done", wirklich: "Really delete?", nicht_gespeichert: "Changes not saved yet", erst_speichern: "Please save or discard first", verwerfen: "Discard", speichern: "Save", fehler: "Not saved", von: "from", bis: "to", temperatur: "Temperature", schaltzeit: "switching time", kopieren: "Copy day to:", alle_tage: "all days", kopieren_los: "Copy", umschalten: "Applies", name: "Name", prog_weg: "Delete program",
    wann: { immer: "always", werktags: "workdays (Mon–Fri, no holidays)", frei: "days off (weekend, holiday, school holidays)", ferien: "school holidays", urlaub: "when everyone is away", manuell: "manual only" },
    heizt: "heating", ruht: "reached", fenster: "window open", gespeichert: "saved", uhr: "", soll: "Target",
    test: "Test", test_was: "What does test mode do?", test_alle: "Test mode is on for all rooms (Heating → Test mode).",
    test_hilfe: "In test mode ARES calculates this room with the schedule as usual but switches nothing: the thermostat stays as it is. Heating → Test mode shows what ARES would have done. Only boiler protection (all radiators open) still switches. Tap “Test” again to end it.",
    test_an: "Test mode on: ARES only calculates and switches nothing in this room." },
};
// Welches Programm läuft gerade? Rückgabe: Symbol, Name, warum, Farbe
const laeuft = (st, en) => {
  const a = st.attributes, L = (d, e) => (en ? e : d);
  if (st.state === "off") return { i: "⏻", n: L("Aus", "Off"), w: "", f: "#a89c86" };
  if (a.preset_mode === "boost") return { i: "🚀", n: "Boost", w: "", f: "#ffb08a" };
  if (st.state === "heat") return { i: "✋", n: L("Manuell", "Manual"), w: L("kein Programm", "no program"), f: "#a0c8eb" };
  if (a.nur_heute) return { i: "📌", n: L("Nur heute", "Only today"), w: `${L("bis", "until")} ${a.nur_heute.bis}`, f: "#e3c98f" };
  const plan = a.heizplan || {}, p = (plan.programme || []).find((x) => x.id === a.programm_id), tag = new Date().getDay();
  const hand = plan.aktiv && plan.aktiv !== "auto", wann = p && p.wann;
  const w = hand ? L("von Hand gewählt", "chosen by hand") : wann === "urlaub" ? L("alle weg", "everyone away")
    : a.ferien ? L("Ferien", "Holidays") : wann === "frei" ? (tag === 0 || tag === 6 ? L("Wochenende", "Weekend") : L("Feiertag", "Public holiday"))
    : wann === "werktags" ? L("Werktag", "Workday") : "";
  return { i: a.ferien && !hand ? "🏖️" : "📅", n: String(a.programm || "–").trim(), w, f: a.ferien && !hand ? "#8fd3c8" : "#e3c98f" };
};
const m2 = (s) => { const [h, m] = String(s).split(":").map(Number); return h * 60 + (m || 0); };
const hm = (x) => `${String(Math.floor(x / 60)).padStart(2, "0")}:${String(x % 60).padStart(2, "0")}`;
const F = (v, d = 1) => (v == null || isNaN(v)) ? "–" : Number(v).toLocaleString("de-AT", { minimumFractionDigits: d, maximumFractionDigits: d });
const farbe = (t) => t >= 21 ? "#ff7a45" : t >= 19.5 ? "#ff9a6a" : t >= 18 ? "#ffb08a" : "#9cc4ff";
const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

class AresHeizplanCard extends HTMLElement {
  setConfig(c) { this.cfg = c || {}; this.sel = c.entity || null; this.tag = (new Date().getDay() + 6) % 7; this.prog = null; this.edit = null; }
  getCardSize() { return 9; }
  static getStubConfig() { return {}; }
  set hass(h) {
    this._h = h;
    const lang = (h.language || "de").startsWith("de") ? "de" : "en";
    this.t = T[lang]; this.tage = TAGE[lang];
    const ents = Object.keys(h.states).filter((e) => e.startsWith("climate.ares_") && h.states[e].attributes.heizplan);
    if (!this.sel || !h.states[this.sel]) this.sel = ents[0] || null;
    this.ents = ents;
    if (!this.entwurf || (this.entwurfFuer !== this.sel && !this._dirty)) this._plan_laden();
    const key = JSON.stringify(ents.map((e) => [e, h.states[e].last_updated]));
    if (key !== this._key && !this._tippt) { this._key = key; this.render(); }
  }
  _plan_laden() {
    const st = this.sel && this._h.states[this.sel];
    this.entwurf = st ? JSON.parse(JSON.stringify(st.attributes.heizplan)) : null;
    this.entwurfFuer = this.sel;
    if (this.entwurf && !this.entwurf.programme.some((p) => p.id === this.prog)) {
      this.prog = st.attributes.programm_id || this.entwurf.programme[0].id;
    }
  }
  _p() { return this.entwurf.programme.find((p) => p.id === this.prog) || this.entwurf.programme[0]; }
  _zeiten(p, d) { for (let i = 0; i < 7; i++) { const v = p.tage[String(d)]; if (v !== "=") return v || []; d = (d + 6) % 7; } return []; }
  _eigene(p, d) { // Tag bearbeiten: „=“ in eigene Kopie verwandeln
    if (p.tage[String(d)] === "=") p.tage[String(d)] = JSON.parse(JSON.stringify(this._zeiten(p, d)));
    return p.tage[String(d)];
  }
  _seg(p, d) {
    const z = [...this._zeiten(p, d)].sort((a, b) => m2(a.von) - m2(b.von)), out = []; let cur = 0;
    z.forEach((x) => { const v = m2(x.von), e = m2(x.bis); if (v > cur) out.push({ von: hm(cur), bis: x.von, t: p.uebrig }); if (e > Math.max(v, cur)) out.push({ von: hm(Math.max(v, cur)), bis: e >= 1440 ? "24:00" : x.bis, t: x.t }); cur = Math.max(cur, e); });
    if (cur < 1440) out.push({ von: hm(cur), bis: "24:00", t: p.uebrig });
    return out;
  }
  _segSetzen(p, d, segs) {
    let von = 0;
    p.tage[String(d)] = segs.map((x, i) => { const bis = i === segs.length - 1 ? 1440 : m2(x.bis); const r = { von: hm(von), bis: bis >= 1440 ? "24:00" : hm(bis), t: x.t }; von = bis; return r; });
  }
  _speichern() { this._dirty = true; } // nur merken – gespeichert wird mit dem Knopf „Speichern“
  async _jetztSpeichern() {
    try {
      await this._h.callService("ares_smart_home", "heizplan_setzen", { entity_id: this.sel, plan: this.entwurf });
      this._dirty = false; this._fehler = null; this._toast = this.t.gespeichert;
    } catch (e) { this._fehler = (e && e.message) || String(e); }
    this.render(); setTimeout(() => { this._toast = null; this.render(); }, 2500);
  }
  _verwerfen() { this._dirty = false; this._hinweis = false; this._plan_laden(); this.render(); }
  _call(svc, data, dom = "climate") { this._h.callService(dom, svc, { entity_id: this.sel, ...data }); }

  render() {
    const h = this._h, t = this.t;
    if (!this.shadowRoot) this.attachShadow({ mode: "open" });
    if (!this.sel) { this.shadowRoot.innerHTML = `${this._css()}<ha-card><div class="leer">${t.keine}</div></ha-card>`; return; }
    const st = h.states[this.sel], a = st.attributes, plan = this.entwurf, p = this._p();
    const kompakt = !!this.cfg.kompakt;
    const prg = (s) => { const l = laeuft(s, t === T.en); return `<div class="r3" style="color:${l.f}" title="${esc(l.n)}">${l.i} ${esc(l.n)}</div>`; };
    const jl = laeuft(st, t === T.en), bis = st.state === "auto" && !a.nur_heute && a.preset_mode !== "boost" && a.naechster_wechsel ? `${t.bis} ${a.naechster_wechsel}` : "";
    const raeume = kompakt ? "" : `<div class="links"><div class="cap">${t.raeume}</div>${this.ents.map((e) => {
      const s = h.states[e], x = s.attributes, an = x.hvac_action === "heating";
      return `<button class="raum ${e === this.sel ? "sel" : ""}" data-raum="${e}"><div class="r1"><span>${esc(x.friendly_name.replace(/^ARES /, ""))}</span><b>${F(x.current_temperature)}°</b></div>
        <div class="r2"><span>${t.soll} ${F(x.temperature)}°</span><span style="color:${x.fenster ? "#9cc4ff" : an ? "#ffb08a" : "#9fe0a8"}">${x.fenster ? t.fenster : an ? t.heizt : t.ruht}</span></div>${prg(s)}</button>`;
    }).join("")}</div>`;
    const testChip = `<button class="chip test ${a.testmodus ? "on" : ""}" data-test ${a.testmodus_alle ? `disabled title="${esc(t.test_alle)}"` : ""} aria-pressed="${!!a.testmodus}"><ha-icon icon="mdi:flask-outline"></ha-icon>${t.test}</button>
      <button class="frage ${this._testHilfe ? "on" : ""}" data-testhilfe aria-label="${esc(t.test_was)}" title="${esc(t.test_was)}">?</button><span class="trenn"></span>`;
    const modi = testChip + [["auto", t.auto], ["heat", t.manuell], ["boost", t.boost], ["off", t.aus]].map(([m, l]) => {
      const on = m === "boost" ? a.preset_mode === "boost" : st.state === m && !(m !== "off" && a.preset_mode === "boost");
      return `<button class="chip ${on ? "on" : ""}" data-modus="${m}">${l}</button>`;
    }).join("");
    const progs = plan.programme.map((x) => `<button class="chip prog ${x.id === p.id ? "on" : ""}" data-prog="${x.id}"><i style="background:${x.id === a.programm_id ? "#5fd39a" : "#6f6758"}"></i>${esc(x.name)}</button>`).join("")
      + (plan.programme.length < 8 ? `<button class="chip neu" data-act="prog_neu">${t.neu}</button>` : "");
    const wann = Object.entries(t.wann).map(([k, l]) => `<option value="${k}" ${p.wann === k ? "selected" : ""}>${l}</option>`).join("");
    const tage = this.tage.map((n, i) => `<button class="tag ${i === this.tag ? "on" : ""} ${p.tage[String(i)] === "=" ? "gleich" : ""}" data-tag="${i}">${n}</button>`).join("");
    const z = this._zeiten(p, this.tag), gleich = p.tage[String(this.tag)] === "=";
    const balken = z.map((x) => `<div class="seg" style="left:${m2(x.von) / 14.4}%;width:${(m2(x.bis) - m2(x.von)) / 14.4}%;background:${farbe(x.t)}">${x.t % 1 ? F(x.t) : F(x.t, 0)}°</div>`).join("");
    const jetzt = new Date(), jm = jetzt.getHours() * 60 + jetzt.getMinutes(), heuteIdx = (jetzt.getDay() + 6) % 7;
    const strich = this.tag === heuteIdx ? `<div class="jetzt" style="left:${jm / 14.4}%"></div>` : "";
    // CCU-Ansicht: der Tag als durchgehende Liste „bis Uhrzeit → Temperatur“
    const segs = this._seg(p, this.tag), MAXS = 13;
    const kopie = this.kopie || new Set();
    const zeilen = `<div class="ccu"><div class="ccu-kopf"><span>Nr.</span><span>${t.von}</span><span>${t.bis}</span><span>${t.temperatur}</span><span></span></div>
      ${segs.map((x, i) => { const letzte = i === segs.length - 1; return `<div class="ccu-zeile">
        <span class="nr">${i + 1}</span><span class="von">${x.von}</span>
        ${letzte ? `<span class="von">24:00</span>` : `<span class="bisfeld"><button class="pm k" data-ccu-schieb="${i}|-10" aria-label="10 Minuten früher">−</button><input type="text" inputmode="numeric" maxlength="5" data-ccu-bis="${i}" value="${x.bis}" aria-label="${t.bis} Uhrzeit, z. B. 13:01" placeholder="hh:mm"><button class="pm k" data-ccu-schieb="${i}|10" aria-label="10 Minuten später">+</button></span>`}
        <span class="tz"><button class="pm" data-ccu-t="${i}|-0.5" aria-label="kälter">−</button><b style="color:${farbe(x.t)}">${F(x.t)}°</b><button class="pm" data-ccu-t="${i}|0.5" aria-label="wärmer">+</button></span>
        ${letzte ? "<span></span>" : `<button class="x" data-ccu-weg="${i}" aria-label="Zeile ${i + 1} löschen" title="Zeile löschen">${this.wegFrage === i ? "?" : "×"}</button>`}</div>`; }).join("")}
      ${segs.length < MAXS ? `<button class="add" data-ccu-add>+ ${t.schaltzeit} <span>(${MAXS - segs.length} ${t.frei_von.replace("8", MAXS)})</span></button>` : ""}</div>
      <div class="box kopie"><span>${t.kopieren}</span>${this.tage.map((n, i) => i === this.tag ? "" : `<button class="tag klein ${kopie.has(i) ? "on" : ""}" data-kopie-tag="${i}">${n}</button>`).join("")}
        <span class="trenn"></span><button class="mini" data-kopie-gruppe="0,1,2,3,4">Mo–Fr</button><button class="mini" data-kopie-gruppe="5,6">Sa–So</button><button class="mini" data-kopie-gruppe="0,1,2,3,4,5,6">${t.alle_tage}</button>
        <button class="gold" data-kopie-los ${kopie.size ? "" : "disabled"}>${kopie.size ? `${t.kopieren_los} (${kopie.size})` : t.kopieren_los}</button></div>`;
    const nh = a.nur_heute;
    this.shadowRoot.innerHTML = `${this._css()}<ha-card><div class="wrap ${kompakt ? "k" : ""}">${raeume}
      <div class="rechts">
        <div class="kopf"><div><div class="titel">${esc(a.friendly_name)}</div><div class="sub">${esc(a.grund || "")}</div></div><div class="chips">${modi}</div></div>
        ${this._testHilfe ? `<div class="testhilfe" role="region" aria-label="${esc(t.test_was)}"><b>${t.test_was}</b><span>${t.test_hilfe}</span>${a.testmodus_alle ? `<span>${t.test_alle}</span>` : ""}<button class="zu" data-testhilfe aria-label="Schließen">×</button></div>` : ""}
        ${a.testmodus ? `<div class="testband"><ha-icon icon="mdi:flask-outline"></ha-icon>${a.testmodus_alle ? t.test_alle : t.test_an}</div>` : ""}
        <div class="laeuft" style="border-color:${jl.f}66"><span class="lcap">${t.laeuft}</span><b style="color:${jl.f}">${jl.i} ${esc(jl.n)}</b><span class="lsub">${[jl.w, bis].filter((x) => x && x !== jl.n).map(esc).join(" · ")}</span></div>
        <div class="zeile2"><div class="cap">${t.programme}</div><label class="fer"><input type="checkbox" data-act="ferien" ${(h.states["switch.ares_smart_home_ferien"] ? h.states["switch.ares_smart_home_ferien"].state === "on" : a.ferien) ? "checked" : ""}> ${t.ferien}</label></div>
        <div class="chips wrapc">${progs}</div>
        <div class="box"><span>${t.umschalten}:</span><select data-act="wann">${wann}</select><input class="pname" data-act="pname" value="${esc(p.name)}" maxlength="30" aria-label="${t.name}">
          ${plan.programme.length > 1 ? `<button class="mini rot" data-act="prog_weg">${t.prog_weg}</button>` : ""}</div>
        <div class="cap">${t.tabelle} · ${esc(p.name)}</div>
        <div class="tage">${tage}</div>
        <div class="bar">${balken}${strich}</div><div class="skala"><span>0</span><span>6</span><span>12</span><span>18</span><span>24</span></div>
        ${zeilen}
        <div class="unten">
          <div class="box">${t.nur_heute}${nh ? ` <b>${F(nh.t)}° ${t.bis} ${nh.bis}</b> <button class="mini" data-act="nh_ende">${t.beenden}</button>` :
            ` <input type="number" step="0.5" min="5" max="30" value="${F((a.temperature || 20) + 1, 1).replace(",", ".")}" data-nh="t"> ${t.bis} <input type="time" value="22:00" data-nh="bis"> <button class="mini" data-act="nh">${t.setzen}</button>`}</div>
        </div>
        ${this._dirty ? `<div class="speicherleiste ${this._hinweis ? "hinweis" : ""}"><span>${this._hinweis ? t.erst_speichern : t.nicht_gespeichert}</span>
          <button class="mini" data-verwerfen>${t.verwerfen}</button><button class="gold gross" data-speichern>${t.speichern}</button></div>` : ""}
        ${this._fehler ? `<div class="speicherleiste hinweis"><span>${t.fehler}: ${esc(this._fehler)}</span></div>` : ""}
        ${this._toast ? `<div class="toast">✓ ${this._toast}</div>` : ""}
      </div></div></ha-card>`;
    this._events();
  }

  _events() {
    const r = this.shadowRoot, p = () => this._p();
    const segs = () => this._seg(p(), this.tag), neu = (l) => { this._segSetzen(p(), this.tag, l); this.wegFrage = null; this._speichern(); this.render(); };
    r.querySelectorAll("[data-ccu-t]").forEach((b) => b.onclick = () => { const [i, d] = b.dataset.ccuT.split("|"); const l = segs(); l[+i].t = Math.max(5, Math.min(30, l[+i].t + +d)); neu(l); });
    const bisSetzen = (i, minute) => {
      const l = segs(), min = m2(l[i].von) + 1, max = (i + 2 < l.length ? m2(l[i + 1].bis) : 1440) - 1;
      l[i].bis = hm(Math.max(min, Math.min(max, minute))); neu(l);
    };
    const lesen = (txt) => { // „13:01“, „13.01“, „1301“, „13“ → Minuten
      const z = String(txt).replace(/[^0-9]/g, ""); if (!z) return null;
      let h, m; if (z.length <= 2) { h = +z; m = 0; } else { h = +z.slice(0, z.length - 2); m = +z.slice(-2); }
      return h > 24 || m > 59 || (h === 24 && m > 0) ? null : h * 60 + m;
    };
    r.querySelectorAll("[data-ccu-bis]").forEach((el) => {
      const i = +el.dataset.ccuBis, alt = el.value;
      el.onfocus = () => { this._tippt = true; el.select(); };
      const fertig = () => { this._tippt = false; const m = lesen(el.value); if (m == null) { el.value = alt; el.style.borderColor = "#e59a8c"; return; } if (hm(m) !== alt) bisSetzen(i, m); };
      el.onchange = fertig; el.onkeydown = (e) => { if (e.key === "Enter") { el.blur(); } };
    });
    r.querySelectorAll("[data-ccu-schieb]").forEach((b) => b.onclick = () => { const [i, d] = b.dataset.ccuSchieb.split("|"); bisSetzen(+i, m2(segs()[+i].bis) + +d); });
    r.querySelectorAll("[data-ccu-weg]").forEach((b) => b.onclick = () => {
      const i = +b.dataset.ccuWeg; if (this.wegFrage !== i) { this.wegFrage = i; return this.render(); }
      const l = segs(); l.splice(i, 1); neu(l);
    });
    const add = r.querySelector("[data-ccu-add]"); if (add) add.onclick = () => {
      const l = segs(), x = l[l.length - 1], v = m2(x.von), mitte = Math.round((v + (1440 - v) / 2) / 15) * 15;
      if (1440 - v < 30) return; l.splice(l.length - 1, 0, { von: x.von, bis: hm(mitte), t: x.t }); neu(l);
    };
    r.querySelectorAll("[data-kopie-tag]").forEach((b) => b.onclick = () => { this.kopie = this.kopie || new Set(); const d = +b.dataset.kopieTag; this.kopie.has(d) ? this.kopie.delete(d) : this.kopie.add(d); this.render(); });
    r.querySelectorAll("[data-kopie-gruppe]").forEach((b) => b.onclick = () => { this.kopie = new Set(b.dataset.kopieGruppe.split(",").map(Number).filter((d) => d !== this.tag)); this.render(); });
    const kl = r.querySelector("[data-kopie-los]"); if (kl) kl.onclick = () => {
      const l = segs(); (this.kopie || new Set()).forEach((d) => this._segSetzen(p(), d, JSON.parse(JSON.stringify(l))));
      this._segSetzen(p(), this.tag, l); this.kopie = null; this._speichern(); this.render();
    };
    r.querySelectorAll("[data-raum]").forEach((b) => b.onclick = () => {
      if (this._dirty && b.dataset.raum !== this.sel) { this._hinweis = true; return this.render(); }
      this.sel = b.dataset.raum; this.edit = null; this.prog = null; this._plan_laden(); this.render();
    });
    const sp = r.querySelector("[data-speichern]"); if (sp) sp.onclick = () => this._jetztSpeichern();
    const vw = r.querySelector("[data-verwerfen]"); if (vw) vw.onclick = () => this._verwerfen();
    const tb = r.querySelector("[data-test]");
    if (tb) tb.onclick = () => { if (!this._h.states[this.sel].attributes.testmodus_alle) this._call("testmodus", { an: !this._h.states[this.sel].attributes.testmodus }, "ares_smart_home"); };
    r.querySelectorAll("[data-testhilfe]").forEach((b) => b.onclick = () => { this._testHilfe = !this._testHilfe; this.render(); });
    r.querySelectorAll("[data-modus]").forEach((b) => b.onclick = () => {
      const m = b.dataset.modus;
      if (m === "boost") this._call("set_preset_mode", { preset_mode: this._h.states[this.sel].attributes.preset_mode === "boost" ? "none" : "boost" });
      else this._call("set_hvac_mode", { hvac_mode: m });
    });
    r.querySelectorAll("[data-prog]").forEach((b) => b.onclick = () => { this.prog = b.dataset.prog; this.edit = null; this.render(); });
    r.querySelectorAll("[data-tag]").forEach((b) => b.onclick = () => { this.tag = +b.dataset.tag; this.edit = null; this.wegFrage = null; this.kopie = null; this.render(); });
    r.querySelectorAll("input,select").forEach((el) => { el.onfocus = () => this._tippt = true; el.onblur = () => { this._tippt = false; }; });
    r.querySelectorAll("[data-act]").forEach((el) => {
      const act = el.dataset.act, i = +el.dataset.i;
      const go = () => {
        const x = p();
        if (act === "minus" || act === "plus") { const z = this._eigene(x, this.tag); z[i].t = Math.max(5, Math.min(30, z[i].t + (act === "plus" ? 0.5 : -0.5))); }
        else if (act === "u_minus" || act === "u_plus") x.uebrig = Math.max(5, Math.min(30, x.uebrig + (act === "u_plus" ? 0.5 : -0.5)));
        else if (act === "edit") { this.edit = i; this.wegFrage = null; this.render(); return; }
        else if (act === "fertig") { this.edit = null; this.wegFrage = null; this.render(); return; }
        else if (act === "weg") {
          if (this.wegFrage !== i) { this.wegFrage = i; this.render(); return; }
          this._eigene(x, this.tag).splice(i, 1); this.edit = null; this.wegFrage = null;
        }
        else if (act === "add") {
          const z = this._eigene(x, this.tag); const last = z.length ? m2(z[z.length - 1].bis) : 360;
          const von = Math.min(last, 22 * 60), bis = Math.min(von + 60, 24 * 60);
          z.push({ von: hm(von), bis: bis >= 1440 ? "24:00" : hm(bis), t: 20 }); this.edit = z.length - 1;
        }
        else if (act === "prog_neu") {
          const id = "p" + Date.now().toString(36);
          this.entwurf.programme.push({ id, name: `${this._h.language?.startsWith("de") ? "Programm" : "Program"} ${this.entwurf.programme.length + 1}`, wann: "manuell", uebrig: x.uebrig,
            tage: JSON.parse(JSON.stringify(x.tage)) });
          this.prog = id;
        }
        else if (act === "prog_weg") { this.entwurf.programme = this.entwurf.programme.filter((q) => q.id !== x.id); this.prog = this.entwurf.programme[0].id; }
        else if (act === "nh") {
          const tt = parseFloat(r.querySelector("[data-nh=t]").value), bis = r.querySelector("[data-nh=bis]").value;
          this._h.callService("ares_smart_home", "nur_heute", { entity_id: this.sel, temperatur: tt, bis }); return;
        }
        else if (act === "nh_ende") { this._h.callService("ares_smart_home", "nur_heute_beenden", { entity_id: this.sel }); return; }
        else return;
        this._speichern(); this.render();
      };
      if (el.tagName === "BUTTON") el.onclick = go;
    });
    const wann = r.querySelector("[data-act=wann]"); if (wann) wann.onchange = () => { p().wann = wann.value; this._speichern(); };
    const pn = r.querySelector("[data-act=pname]"); if (pn) pn.onchange = () => { p().name = pn.value || p().name; this._tippt = false; this._speichern(); this.render(); };
    const gl = r.querySelector("[data-act=gleich]"); if (gl) gl.onchange = () => {
      const x = p(); x.tage[String(this.tag)] = gl.checked ? "=" : JSON.parse(JSON.stringify(this._zeiten(x, this.tag))); this._speichern(); this.render();
    };
    const fe = r.querySelector("[data-act=ferien]"); if (fe) fe.onchange = () => this._h.callService("switch", fe.checked ? "turn_on" : "turn_off", { entity_id: "switch.ares_smart_home_ferien" });
    r.querySelectorAll("input[type=time][data-f]").forEach((el) => el.onchange = () => {
      const z = this._eigene(p(), this.tag), i = +el.dataset.i; let v = el.value || "00:00";
      if (el.dataset.f === "bis" && v === "23:59") v = "24:00";
      z[i][el.dataset.f] = v; if (m2(z[i].bis) <= m2(z[i].von)) z[i].bis = hm(Math.min(1440, m2(z[i].von) + 30)).replace("24:00", "24:00");
      z.sort((a, b) => m2(a.von) - m2(b.von)); this._tippt = false; this._speichern();
    });
  }

  _css() {
    return `<style>
    :host{--g:#e3c98f;--bg:#1a171e;--bg2:#14120f;--li:#3a3228;--tx:#f3ecdf;--mu:#b3a891}
    ha-card{background:rgba(15,13,18,.82);color:var(--tx);border:1px solid var(--li);border-radius:18px;overflow:hidden;font-family:Inter,var(--primary-font-family),sans-serif}
    .leer{padding:20px;color:var(--mu)}
    .wrap{display:flex;gap:16px;padding:16px}.wrap.k .rechts{padding:0}
    .links{width:240px;display:flex;flex-direction:column;gap:8px;flex:none}
    .rechts{flex:1;min-width:0;display:flex;flex-direction:column;gap:10px;position:relative}
    .cap{font-size:11px;letter-spacing:1.4px;color:var(--g);font-weight:700;text-transform:uppercase}
    button{font-family:inherit;cursor:pointer;color:var(--tx)}
    .raum{text-align:left;background:var(--bg);border:1px solid var(--li);border-radius:12px;padding:10px 12px;min-height:56px}
    .raum.sel{background:#2a2318;border:2px solid var(--g)}
    .r1{display:flex;justify-content:space-between;font-weight:600}.r1 b{font-size:20px}
    .r2{display:flex;justify-content:space-between;font-size:12px;color:var(--mu);margin-top:4px;gap:6px}
    .r3{font-size:12px;font-weight:600;margin-top:4px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
    .laeuft{display:flex;align-items:baseline;gap:10px;flex-wrap:wrap;padding:10px 14px;border-radius:12px;background:var(--bg);border:1px solid}
    .laeuft b{font-size:16px}.lcap{font-size:12px;color:var(--mu)}.lsub{font-size:13px;color:var(--mu)}
    .kopf{display:flex;justify-content:space-between;align-items:flex-start;gap:10px;flex-wrap:wrap}
    .titel{font-size:22px;font-weight:700}.sub{font-size:12px;color:var(--mu);margin-top:2px}
    .chips{display:flex;gap:6px}.wrapc{flex-wrap:wrap}
    .chip{min-height:40px;border-radius:999px;padding:6px 14px;font-size:13px;font-weight:600;background:#1f1b23;border:1px solid var(--li);display:flex;align-items:center;gap:8px}
    .chip.on{background:#2a2318;border:2px solid var(--g)}
    .chip.test ha-icon{--mdc-icon-size:18px;color:#b8b0ff}.chip.test.on{background:#2a2540;border:2px solid #b8b0ff;color:#e6e2ff}.chip.test[disabled]{opacity:.7}
    .frage{width:32px;height:32px;min-width:32px;border-radius:50%;border:1px solid var(--g);background:#2a2318;color:var(--g);font-weight:700;font-size:15px;align-self:center;padding:0}
    .frage.on{background:var(--g);color:#1a1408}.chips .trenn{width:1px;align-self:stretch;background:var(--li);margin:4px 4px}
    .testhilfe{position:relative;background:#f3ead8;color:#1a1408;border-radius:14px;padding:14px 44px 14px 16px;font-size:14px;line-height:1.5;display:flex;flex-direction:column;gap:6px}
    .testhilfe .zu{position:absolute;top:6px;right:8px;background:none;border:0;font-size:22px;color:#6a5a3a;min-height:32px}
    .testband{display:flex;align-items:center;gap:10px;background:#2a2540;border:1px solid #b8b0ff;color:#e6e2ff;border-radius:12px;padding:10px 14px;font-size:14px;font-weight:600}
    .testband ha-icon{--mdc-icon-size:20px;color:#b8b0ff}.chip i{width:8px;height:8px;border-radius:50%;display:inline-block}
    .chip.neu{background:transparent;border:1px dashed #5a4e3c;color:var(--g)}
    .zeile2{display:flex;justify-content:space-between;align-items:center}
    .fer{font-size:13px;color:var(--mu);display:flex;gap:6px;align-items:center}
    .box{display:flex;align-items:center;gap:8px;background:var(--bg2);border:1px solid var(--li);border-radius:10px;padding:8px 12px;font-size:13px;color:#c9bfab;flex-wrap:wrap}
    select,input{background:#1f1b23;color:var(--tx);border:1px solid var(--li);border-radius:8px;padding:6px 8px;font:inherit;font-size:13px}
    .pname{flex:1;min-width:100px}input[type=number]{width:64px}
    .tage{display:flex;gap:6px}.tag{width:48px;height:40px;border-radius:10px;font-weight:600;background:#1f1b23;border:1px solid var(--li);color:#c9bfab}
    .tag.on{background:var(--g);color:#1a1408;border-color:var(--g)}.tag.gleich:not(.on){opacity:.65}
    .bar{position:relative;height:30px;background:var(--bg2);border:1px solid var(--li);border-radius:8px;overflow:hidden}
    .seg{position:absolute;top:0;bottom:0;color:#1a1408;font-size:11px;font-weight:700;display:flex;align-items:center;justify-content:center;border-radius:5px;overflow:hidden}
    .jetzt{position:absolute;top:0;bottom:0;width:2px;background:#fff}
    .skala{display:flex;justify-content:space-between;font-size:10px;color:#8f8676;margin-top:-6px}
    .zeiten{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:8px}
    .zeit{display:flex;align-items:center;gap:6px;background:var(--bg2);border:1px solid var(--li);border-radius:10px;padding:4px 6px}
    .ccu{display:flex;flex-direction:column;gap:6px}
    .ccu-kopf,.ccu-zeile{display:grid;grid-template-columns:40px 70px 170px 1fr 44px;gap:10px;align-items:center}
    .ccu-kopf{font-size:12px;color:var(--mu);padding:0 12px}
    .ccu-zeile{background:var(--bg2);border:1px solid var(--li);border-radius:10px;padding:6px 12px;min-height:52px}
    .ccu-zeile .von{font-size:16px;font-weight:600}
    .ccu-zeile .bisfeld{display:flex;align-items:center;gap:6px}
    .ccu-zeile .bisfeld input{height:40px;font-size:17px;font-weight:600;width:74px;text-align:center;padding:0 4px}
    .pm.k{width:34px;height:34px;font-size:16px}
    .ccu-zeile .tz{display:flex;align-items:center;gap:10px}.ccu-zeile .tz b{font-size:18px;width:56px;text-align:center}
    .x{width:40px;height:40px;border-radius:9px;border:1px solid var(--li);background:transparent;color:#e59a8c;font-size:18px}
    .speicherleiste{position:sticky;bottom:8px;z-index:3;display:flex;align-items:center;gap:10px;background:#2a2318;border:2px solid var(--g);border-radius:12px;padding:10px 14px;box-shadow:0 6px 24px rgba(0,0,0,.5)}
    .speicherleiste span{flex:1;font-size:14px;font-weight:600}.speicherleiste.hinweis{border-color:#e59a8c;background:#2a1a18}
    .gold.gross{background:var(--g);color:#1a1408;border:0;border-radius:10px;padding:0 22px;height:44px;font-weight:700;font-size:15px}
    .toast{position:static !important;align-self:flex-end}
    .kopie{gap:6px;flex-wrap:wrap}.kopie .trenn{width:1px;height:24px;background:var(--li);margin:0 4px}.kopie .mini{min-height:36px}.tag.klein{width:auto;padding:0 12px;height:36px}
    .kopie .gold{background:var(--g);color:#1a1408;border:0;border-radius:9px;padding:0 16px;height:36px;font-weight:700}.kopie .gold[disabled]{opacity:.4}
    .zeit.edit{grid-column:span 2;padding:8px 10px;flex-wrap:wrap;gap:8px;border-color:var(--g)}
    .zeit.edit .lbl{font-size:12px;color:var(--mu)}
    .zeit.edit input[type=time]{height:40px;font-size:15px}
    .zeit.edit .trenn{width:1px;height:28px;background:var(--li);margin:0 2px}
    .zeit.edit .gold{background:var(--g);color:#1a1408;border:0;border-radius:9px;padding:0 16px;height:40px;font-weight:700}
    .zt{flex:1;display:flex;align-items:center;gap:6px;background:none;border:0;font-size:16px;min-height:40px;text-align:left}
    .zt .nr{font-size:10px;color:#8f8676;width:12px}
    .pm{width:40px;height:40px;border-radius:9px;border:1px solid var(--li);background:#1f1b23;font-size:18px}
    .temp{font-size:17px;font-weight:700;width:44px;text-align:center}
    .add{min-height:52px;border-radius:10px;border:1px dashed #5a4e3c;background:transparent;color:var(--g);font-weight:600}.add span{color:#8f8676;font-weight:400}
    .unten{display:flex;gap:8px;flex-wrap:wrap}
    .mini{border-radius:8px;border:1px solid #5a4e3c;background:transparent;color:var(--g);padding:6px 10px;min-height:34px}.mini.rot{color:#e59a8c;border-color:#6a3a2e}
    .toast{position:absolute;right:0;bottom:-4px;background:#18241b;color:#9fe0a8;border-radius:8px;padding:4px 10px;font-size:12px}
    @media (max-width:700px){.wrap{flex-direction:column}.links{width:auto}.zeiten{grid-template-columns:1fr}.zeit.edit{grid-column:auto}}
    </style>`;
  }
}
if (!customElements.get("ares-heizplan-card")) {
  customElements.define("ares-heizplan-card", AresHeizplanCard);
  (window.customCards = window.customCards || []).push({ type: "ares-heizplan-card", name: "ARES Heiztabelle", description: "Räume und Wochenprogramme von ARES", preview: false });
  console.info(`%c ARES Heiztabelle ${VER} `, "background:#e3c98f;color:#1a1408;border-radius:4px");
}
})();
