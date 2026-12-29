/* Haus-Übersicht: 3D-Haus mit Live-Werten. Zeichenfläche 1280 × 800, wird auf den Bildschirm skaliert. */
(() => {
const V = "1";
const esc = (s) => String(s ?? "").replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
const F = (v, d = 1) => v == null || isNaN(v) ? "–" : Number(v).toLocaleString("de-AT", { minimumFractionDigits: d, maximumFractionDigits: d });
const ic = (n, s = 20, c = "#e3c98f") => `<ha-icon icon="mdi:${n}" style="--mdc-icon-size:${s}px;width:${s}px;height:${s}px;color:${c};flex:none"></ha-icon>`;
/* Außenlampen im Dunkeln: heller Bildausschnitt plus Lichtschein */
const LP = [[268, 507], [1018, 507], [1273, 507]], pf = (x, y) => `${x + 220}px ${y + 80}px`;
const rg = (f, x, y, c) => `radial-gradient(${f} at ${pf(x, y)},${c},transparent)`;
const LMP = LP.map(([x, y], i) => rg(`ellipse ${i ? "95px 62px" : "17px 34px"}`, x, y + 14, "#000 12%")).join(","), LMH = rg("ellipse 150px 95px", 1090, 470, "#000 35%");
const LSP = LP.map(([x, y], i) => [rg("circle 9px", x, y, "rgba(255,243,218,1) 52%"), rg(`circle ${i ? 48 : 24}px`, x, y, "rgba(255,190,105,.55)"), rg(`ellipse ${i ? 90 : 44}px ${i ? 20 : 13}px`, x, y + 30, "rgba(255,185,100,.34)")].join(",")).join(",");
const LSH = [rg("circle 10px", 1090, 442, "rgba(255,244,220,1) 25%"), rg("circle 75px", 1090, 445, "rgba(255,190,105,.5)"), rg("ellipse 85px 55px", 1134, 470, "rgba(255,196,115,.6)")].join(",");
/* Offenes Fenster als kleine Zeichnung */
const FO = (x, y, b, h, tag) => `<svg class="fo" style="left:${x}px;top:${y}px;width:${b}px;height:${h}px" viewBox="0 0 56 48"><defs><linearGradient id="hm" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${tag ? "#7fa9cf" : "#0d1a30"}"/><stop offset="1" stop-color="${tag ? "#dbe8f2" : "#2b4468"}"/></linearGradient></defs><rect x="12" y="5" width="32" height="37" fill="url(#hm)"/><path d="M12 5h32v37H12z" fill="none" stroke="#fff" stroke-width="2.6"/><path d="M12 5L2 1v45l10-4zM44 5l10-4v45l-10-4z" fill="rgba(190,215,235,.35)" stroke="#fff" stroke-width="2.2" stroke-linejoin="round"/><g fill="none" stroke="#cfe6ff" stroke-width="1.8" stroke-linecap="round"><path class="wi" d="M18 17c5-4 8 4 13 0s6-2 7-1"/><path class="wi w2" d="M18 27c5-4 8 4 13 0s6-2 7-1"/></g></svg>`;
const G = "#8fd39a", R = "#ffab9a", O = "#f2b160", BL = "#8cc4e8";
const WT = { "clear-night": "Klar", cloudy: "Bewölkt", exceptional: "Unwetter", fog: "Nebel", hail: "Hagel", lightning: "Gewitter", "lightning-rainy": "Gewitter", partlycloudy: "Teils bewölkt", pouring: "Starkregen", rainy: "Regen", snowy: "Schnee", "snowy-rainy": "Schneeregen", sunny: "Sonnig", windy: "Windig", "windy-variant": "Windig" };
const WI = { "clear-night": "weather-night", cloudy: "weather-cloudy", exceptional: "alert-outline", fog: "weather-fog", hail: "weather-hail", lightning: "weather-lightning", "lightning-rainy": "weather-lightning-rainy", partlycloudy: "weather-partly-cloudy", pouring: "weather-pouring", rainy: "weather-rainy", snowy: "weather-snowy", "snowy-rainy": "weather-snowy-rainy", sunny: "weather-sunny", windy: "weather-windy", "windy-variant": "weather-windy" };
const TG = ["So", "Mo", "Di", "Mi", "Do", "Fr", "Sa"];
const TL = ["Sonntag", "Montag", "Dienstag", "Mittwoch", "Donnerstag", "Freitag", "Samstag"], MO = ["Jänner", "Februar", "März", "April", "Mai", "Juni", "Juli", "August", "September", "Oktober", "November", "Dezember"];
const uhr = (x) => x ? new Date(x).toLocaleTimeString("de-AT", { hour: "2-digit", minute: "2-digit" }) : "–";
/* Raumflächen im Bild: [x0, x1, y0, y1] */
const FL = { o1: [297, 469, 250, 385], o2: [469, 640, 250, 385], o3: [640, 811, 250, 385], o4: [811, 983, 250, 385], e1: [297, 503, 408, 543], e2: [503, 686, 408, 543], e3: [686, 823, 408, 543], e4: [823, 983, 408, 543] };
const RB = { x: 274.667, y: 240, w: 730.667, h: 320 };
const AUSSEN = "polygon(evenodd,0 0,1720px 0,1720px 625px,0 625px,0 0,860px 132px,1252px 342px,1220px 342px,1220px 625px,501px 625px,501px 342px,468px 342px,860px 132px)";
if (!document.getElementById("h3d-font")) { const l = document.createElement("link"); l.id = "h3d-font"; l.rel = "stylesheet"; l.href = "https://fonts.googleapis.com/css2?family=Playfair+Display:wght@500&display=swap"; document.head.appendChild(l); }
const punkte = (r, n, w, h, z) => { const o = []; for (let k = 0; k < n; k++) o.push(`radial-gradient(${r}px ${r}px at ${(k * 67 + z) % w}px ${(k * 113 + z) % h}px,rgba(255,255,255,.95),rgba(255,255,255,0))`); return o.join(","); };
const CSS = `
:host{display:block;position:relative;width:100%;height:100vh;height:100dvh;background:#0b0908;overflow:hidden}
#b{position:absolute;left:0;top:0;width:1280px;height:800px;transform-origin:0 0;font:500 15px Inter,'Segoe UI',Roboto,sans-serif;line-height:1.25;color:#f3ecdc;user-select:none;-webkit-user-select:none}
#b *{box-sizing:border-box}
.a{position:absolute}.voll{position:absolute;left:-220px;top:-80px;width:1720px;height:960px}.voll>.voll{left:0;top:0}
.eb{position:absolute;left:0;top:0;width:1280px;height:800px;pointer-events:none}.eb>*{pointer-events:auto}#b{overflow:hidden}
.t{transition:opacity 2.5s}
.gl{background:linear-gradient(150deg,rgba(34,26,16,.74),rgba(10,8,7,.82));border:1.5px solid rgba(232,204,140,.55);border-radius:14px}
.k{cursor:pointer}.k:active{filter:brightness(1.3)}
.r{display:flex;align-items:center;gap:10px}.c{display:flex;flex-direction:column}.sb{justify-content:space-between}
.hd{font-size:11px;letter-spacing:.17em;text-transform:uppercase;color:#d8c08a;font-weight:600;white-space:nowrap}
.s{color:#d6caaa;font-size:12.5px;font-weight:400;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}.t1{font-size:16px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}.t15{font-size:15px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.ln{border-top:1px solid rgba(232,204,140,.2)}
h1{margin:3px 0 0;font:500 29px/1.14 'Playfair Display',Georgia,serif;color:#f7edd5}
.tp{position:absolute;background:rgba(12,9,7,.76);border:1px solid rgba(232,204,140,.6);border-radius:11px;padding:4px 8px 6px;white-space:nowrap;transition:border-color 1s}
.tp .z{display:flex;align-items:center;gap:7px;line-height:1.15;font-size:25px;letter-spacing:-.7px}
.tp .n{display:flex;align-items:center;gap:6px;font-size:13px;line-height:1.2;font-weight:600;color:#f0d9a2;letter-spacing:-.1px}
.tp .n i{font-style:normal;font-weight:400;color:#d6caaa}.tp .n em{font-style:normal;color:#b5dcf5;display:flex;align-items:center;gap:2px}
.st{position:absolute;height:20px;display:flex;align-items:center;gap:7px;font-size:12px;color:#efe3c6;white-space:nowrap}
.st b{font-size:10.5px;letter-spacing:.07em;text-transform:uppercase;color:#e3c98f;font-weight:600}
.ch{display:flex;align-items:center;gap:5px;padding:6px 10px;font-size:12.5px;white-space:nowrap}
.gold{background:#e3c98f;color:#17110a;border-color:#e3c98f}
.bt{flex:1;display:flex;align-items:center;justify-content:center;gap:9px;font-size:14px;white-space:nowrap}
.bt.an{border-color:#f3e3bd;background:linear-gradient(150deg,rgba(150,112,48,.92),rgba(98,70,28,.92));box-shadow:0 0 14px rgba(240,200,120,.45)}.bt.off{opacity:.5}
.tl{position:absolute;top:436px;width:86px;height:112px;border-radius:14px}.tl.an{animation:tg 2.4s ease-in-out infinite}@keyframes tg{50%{opacity:.72}}
.ts{position:absolute;top:419px;transform:translateX(-50%);display:flex;align-items:center;gap:5px;white-space:nowrap;height:27px;padding:0 11px;border-radius:14px;font-size:15px;font-weight:700;color:#17110a;box-shadow:0 0 16px rgba(0,0,0,.6)}.ts:after{content:"";position:absolute;left:50%;bottom:-6px;margin-left:-7px;border:7px solid transparent;border-bottom:0;border-top-color:inherit}.ts.mz:after{display:none}
.fo{position:absolute;overflow:visible;filter:drop-shadow(0 0 3px #ff5a46) drop-shadow(0 0 9px rgba(255,80,60,.85))}.wi{animation:wi 2.6s ease-in-out infinite}.w2{animation-delay:-1.3s}@keyframes wi{0%{transform:translateX(-3px);opacity:.25}50%{opacity:1}100%{transform:translateX(5px);opacity:.25}}
.fc{position:absolute;height:23px;display:flex;align-items:center;gap:5px;padding:0 8px;border-radius:12px;font-size:12.5px;font-weight:600;white-space:nowrap;color:#f3ead6;background:rgba(14,11,8,.88);border:1px solid}
.sw{animation:sw 9s ease-in-out infinite;transform-origin:1207px 341px}@keyframes sw{0%,100%{transform:rotate(-7deg)}50%{transform:rotate(9deg)}}.ld{animation:ld 1.8s ease-in-out infinite}@keyframes ld{50%{opacity:.25}}
#cam>#cb{position:absolute;z-index:3;width:auto!important;height:22px!important;display:flex!important;align-items:center;gap:6px;right:8px;top:7px;padding:0 9px;font-size:11.5px;font-weight:600;border-radius:12px;background:rgba(17,13,10,.82);pointer-events:none}
.ra{animation:ra 6s linear infinite;opacity:0;transform-box:fill-box;transform-origin:center}@keyframes ra{0%{transform:translate(0,0) scale(.45);opacity:0}12%{opacity:.75}60%{opacity:.4}100%{transform:translate(-46px,-66px) scale(3.1);opacity:0}}
.puls{animation:pu 2s ease-in-out infinite}@keyframes pu{50%{opacity:.45}}
.sn1{background-image:${punkte(3.5, 9, 300, 260, 0)};background-size:300px 260px;animation:fa 14s linear infinite}
.sn2{background-image:${punkte(2.4, 7, 210, 190, 20)};background-size:210px 190px;opacity:.75;animation:fb 22s linear infinite}
@keyframes fa{to{background-position:60px 520px}}@keyframes fb{to{background-position:42px 380px}}
.re{background-image:radial-gradient(1px 16px at 20px 30px,rgba(200,220,255,.6),transparent),radial-gradient(1px 14px at 90px 110px,rgba(200,220,255,.5),transparent),radial-gradient(1px 18px at 150px 60px,rgba(200,220,255,.55),transparent),radial-gradient(1px 12px at 200px 170px,rgba(200,220,255,.45),transparent);background-size:230px 200px;animation:rg .9s linear infinite}
@keyframes rg{to{background-position:-20px 200px}}
.ne{background:radial-gradient(60% 30% at 20% 70%,rgba(230,230,235,.3),transparent 70%),radial-gradient(50% 25% at 80% 60%,rgba(230,230,235,.26),transparent 70%)}
#cam{overflow:hidden}#cam>*{display:block;width:100%;height:100%}
#cam>#cd{position:absolute;width:auto;height:auto;display:block;left:8px;bottom:7px;padding:3px 9px;font-size:12px;border-radius:12px;background:rgba(17,13,10,.8);pointer-events:none}
#fr{position:absolute;inset:0;background:rgba(0,0,0,.6);display:none;align-items:center;justify-content:center;z-index:9}`;
class Haus3dCard extends HTMLElement {
  setConfig(c) { if (!c || !c.raeume) throw new Error("raeume fehlt"); this.c = c; this._alt = {}; if (this.shadowRoot) { this.shadowRoot.innerHTML = ""; this._bau(); } }
  getCardSize() { return 14; }
  connectedCallback() {
    if (!this.shadowRoot) { this.attachShadow({ mode: "open" }); this.shadowRoot.addEventListener("click", (e) => this._klick(e)); }
    if (!this._b) this._bau();
    this._ro = new ResizeObserver(() => this._skal()); this._ro.observe(this); this._skal();
    this._u = setInterval(() => this._neu(), 20000); this._abo(); if (this._h) this._neu();
  }
  disconnectedCallback() { this._ro?.disconnect(); clearInterval(this._u); if (this._unsub) { this._unsub.then((f) => f()).catch(() => {}); this._unsub = null; } }
  set hass(h) {
    this._h = h; for (const k of this._kd || []) k.hass = h; this._abo();
    const j = Date.now(); if (!this._lz || j - this._lz > 900) { this._lz = j; this._neu(); }
    else if (!this._w) this._w = setTimeout(() => { this._w = null; this._lz = Date.now(); this._neu(); }, 900);
  }
  _abo() { if (this._unsub || !this._h || !this.isConnected) return; this._unsub = this._h.connection.subscribeMessage((m) => { this._fc = m.forecast; this._neu(); }, { type: "weather/subscribe_forecast", entity_id: this.c.e.wetter, forecast_type: "daily" }); this._unsub.catch(() => { this._unsub = null; }); }
  _skal() {
    if (!this._b) return; const w = this.clientWidth, h = this.clientHeight; if (!w || !h) return;
    const q = w / h, W = Math.round(Math.max(1280, Math.min(1720, 800 * q))), H = Math.round(Math.max(800, Math.min(960, 1280 / q))), s = Math.min(w / W, h / H), dx = W - 1280, dy = H - 800;
    this._b.style.width = W + "px"; this._b.style.height = H + "px"; this._b.style.transform = `translate(${(w - W * s) / 2}px,${(h - H * s) / 2}px) scale(${s})`;
    const g = (id, x, y) => { const e = this.shadowRoot.getElementById(id); if (e) e.style.transform = `translate(${x}px,${y}px)`; };
    g("hinten", dx / 2, dy / 2); g("vorne", dx / 2, dy / 2); g("links", 0, dy / 2); g("rechts", dx, dy / 2); g("unten", 0, dy);
    const li = this.shadowRoot.getElementById("li"), nv = this.shadowRoot.getElementById("nav"); if (li) li.style.width = W - 44 + "px";
    if (nv) { const k = Math.min(1, W * s / 1280); nv.style.left = 26 * k / s + "px"; nv.style.top = 8 * k / s + "px"; nv.style.width = W * s / k - 52 + "px"; nv.style.transformOrigin = "0 0"; nv.style.transform = `scale(${k / s})`; }
  }
  async _bau() {
    const B = this.c.bild, v = "?v=" + (this.c.bv || V);
    const rl = this.c.raeume.map((r, i) => { const [x0, x1, y0, y1] = FL[r.platz]; return ["h", "hd"].map((z) => `<div class="a t" id="r${z}${i}" style="left:${x0}px;top:${y0}px;width:${x1 - x0}px;height:${y1 - y0}px;opacity:0;background:url(${B}${z}_b2.svg${v}) ${RB.x - x0}px ${RB.y - y0}px/${RB.w}px ${RB.h}px no-repeat"></div>`).join(""); }).join("");
    this.shadowRoot.innerHTML = `<style>${CSS}</style><div id="b"><div id="hinten" class="eb" style="pointer-events:none"><img class="voll" src="${B}abend_b3.svg${v}"><img class="voll t" id="tag" style="opacity:0" src="${B}tag_b2.svg${v}">${rl}
<div class="voll t" id="nacht" style="opacity:0;background:rgba(5,6,14,.42);clip-path:${AUSSEN}"></div><div class="voll" style="clip-path:${AUSSEN};pointer-events:none">${[["p", LMP, LSP], ["h", LMH, LSH]].map(([k, m, l]) => `<div class="voll t" id="al${k}" style="opacity:0;background:url(${B}abend_b2.svg${v}) 0 0/1720px 960px;filter:brightness(1.95) sepia(.22);-webkit-mask:${m};mask:${m}"></div><div class="voll t" id="as${k}" style="opacity:0;background:${l}"></div>`).join("")}<div class="voll t" id="als" style="opacity:0;clip-path:polygon(1219px 452px,1720px 566px,1720px 626px,1219px 626px);background:url(${B}abend_b2.svg${v}) 0 0/1720px 960px;filter:brightness(1.9);-webkit-mask:radial-gradient(circle 420px at 1219px 462px,#000 30%,transparent);mask:radial-gradient(circle 420px at 1219px 462px,#000 30%,transparent)"></div><div class="voll t" id="ass" style="opacity:0;filter:blur(9px)"><div class="voll" style="clip-path:polygon(1219px 452px,1720px 566px,1720px 626px,1219px 626px);background:radial-gradient(circle 430px at 1219px 462px,rgba(255,244,218,.5),rgba(255,238,200,.13) 50%,transparent)"></div></div></div>
<div class="a t" id="kd" style="left:297px;top:567px;width:686px;height:133px;opacity:0;background:rgba(5,4,6,.55);pointer-events:none"></div><div class="a t" id="kh" style="left:297px;top:567px;width:686px;height:133px;opacity:0;background:radial-gradient(ellipse 55% 95% at 50% 0,rgba(255,214,150,.3),transparent);pointer-events:none"></div>
<div class="a t" id="bd" style="left:823px;top:408px;width:160px;height:135px;opacity:0;background:rgba(4,5,10,.5);pointer-events:none"></div><div class="a t" id="bh" style="left:823px;top:408px;width:160px;height:135px;opacity:0;background:radial-gradient(ellipse 75% 100% at 50% 0,rgba(255,240,212,.5),transparent);pointer-events:none"></div><div class="voll" id="wx" style="clip-path:${AUSSEN};pointer-events:none"></div>
<div class="a t" id="glut" style="left:395px;top:590px;width:150px;height:130px;opacity:0;background:radial-gradient(circle at 50% 45%,rgba(255,140,40,.55),transparent 65%);pointer-events:none"></div></div>
<div class="a" style="inset:0;background:linear-gradient(90deg,rgba(6,5,4,.5),transparent 24%,transparent 78%,rgba(6,5,4,.4));pointer-events:none"></div>
<div id="vorne" class="eb"><div id="fl" style="pointer-events:none"></div><div id="sc" style="pointer-events:none"></div><div id="fk"></div><div id="kz"></div><div id="mu"></div><div id="dach"></div><div id="rm"></div><div id="ke"></div><div class="a k" data-a="solar" style="left:1000px;top:360px;width:210px;height:162px"></div></div>
<div class="a" id="nav" style="left:22px;top:2px;width:1236px;height:46px"></div>
<div id="links" class="eb"><div class="a" id="gr" style="left:24px;top:67px;width:300px"></div><div class="a r" id="ci" style="left:22px;top:160px;gap:7px;flex-wrap:wrap;width:262px;row-gap:6px"></div>
<div class="a gl c k" id="we" data-a="wetter" style="left:22px;top:258px;width:236px;height:158px;padding:11px 13px;justify-content:space-between"></div>
<div class="a gl c" id="hi" style="left:22px;top:588px;width:250px;height:138px;padding:4px 13px"></div>
</div><div id="rechts" class="eb"><div class="a gl k" id="cam" data-a="kamera" style="left:976px;top:68px;width:282px;height:160px"><div id="cb"></div></div>
<div class="a gl c" id="so" style="left:1008px;top:588px;width:250px;height:138px;padding:4px 13px"></div></div>
<div id="unten" class="eb"><div class="a r" id="li" style="left:22px;top:741px;width:1236px;height:46px;align-items:stretch;gap:9px"></div></div><div id="fr"></div></div>`;
    this._b = this.shadowRoot.getElementById("b"); this._alt = {}; this._kd = []; this._skal();
    const help = await window.loadCardHelpers(); const f = async (id, cfg) => { if (!cfg) return; const k = help.createCardElement(cfg); if (this._h) k.hass = this._h; this._kd.push(k); this.shadowRoot.getElementById(id).appendChild(k); };
    await f("nav", this.c.nav); await f("cam", this.c.kamera); const cd = document.createElement("div"); cd.id = "cd"; cd.textContent = "Garten"; this.shadowRoot.getElementById("cam").appendChild(cd);
    if (this.c.steckdosen) { const k = help.createCardElement(this.c.steckdosen); k.style.cssText = "position:absolute;width:0;height:0;overflow:hidden;opacity:0;pointer-events:none"; this._sd = k; if (this._h) k.hass = this._h; this._kd.push(k); this._b.appendChild(k); }
    if (this._h) this._neu();
  }
  _set(id, html) { if (this._alt[id] === html) return; this._alt[id] = html; const e = this.shadowRoot.getElementById(id); if (e) e.innerHTML = html; }
  _op(id, v) { const e = this.shadowRoot.getElementById(id); if (e && e.style.opacity !== String(v)) e.style.opacity = v; }
  _fire(cfg) { const e = new Event("hass-action", { bubbles: true, composed: true }); e.detail = { config: { tap_action: cfg }, action: "tap" }; this.dispatchEvent(e); }
  _klick(ev) {
    const z = ev.composedPath().find((x) => x.dataset && x.dataset.a); if (!z || !this._h) return; const a = z.dataset.a, h = this._h;
    if (a.startsWith("t:")) return h.callService("homeassistant", "toggle", { entity_id: a.slice(2) });
    if (a.startsWith("i:")) return this.dispatchEvent(new CustomEvent("hass-more-info", { bubbles: true, composed: true, detail: { entityId: a.slice(2) } }));
    if (a === "aus") { const l = this.c.lichter.map((x) => x[1]).filter((e) => h.states[e]?.state === "on"); if (l.length) h.callService("homeassistant", "turn_off", { entity_id: l }); return; }
    if (a === "steck") return this._sd?._auf ? this._sd._auf() : null;
    if (a === "boost") return this._frage();
    if (a === "zu") return void (this.shadowRoot.getElementById("fr").style.display = "none");
    if (a === "los") { this.shadowRoot.getElementById("fr").style.display = "none"; return h.callService("climate", "set_preset_mode", { preset_mode: "boost" }, { entity_id: this.c.boost }); }
    if (a === "bericht") { z.classList.add("puls"); setTimeout(() => z.classList.remove("puls"), 6000); }
    if (this.c.tap[a]) this._fire(this.c.tap[a]);
  }
  _frage() { const f = this.shadowRoot.getElementById("fr"); f.style.display = "flex"; f.innerHTML = `<div class="gl c" style="padding:24px 28px;gap:20px;background:#1a140d"><span style="font-size:19px">Heizung Boost starten?</span><div class="r"><div class="gl bt k" data-a="zu" style="padding:13px 24px">Abbrechen</div><div class="gl bt gold k" data-a="los" style="padding:13px 24px">${ic("rocket-launch-outline", 20, "#17110a")}Starten</div></div></div>`; }
  _neu() {
    if (!this._h || !this._b) return; const S = this._h.states, E = this.c.e; const st = (e) => S[e]?.state, at = (e, a) => S[e]?.attributes?.[a], n = (e) => parseFloat(S[e]?.state);
    const seit = (t) => { const m = Math.max(0, Math.floor((Date.now() - new Date(t)) / 60000)); return m < 60 ? m + " min" : m < 1440 ? Math.floor(m / 60) + " h" : Math.round(m / 1440) + " Tg"; };
    const jz = new Date(), hh = jz.getHours();
    if (this.c.dusche_js) try { (this._dj ||= new Function("hass", "states", this.c.dusche_js))(this._h, S); } catch (e) { /* nur für das Fenster */ }
    this._set("gr", `<span class="hd">${TL[jz.getDay()]} · ${jz.getDate()}. ${MO[jz.getMonth()]}</span><h1>${hh < 11 ? "Guten Morgen" : hh < 18 ? "Guten Tag" : "Guten Abend"},<br>${esc(this.c.namen)}</h1>`);
    /* Licht und Himmel */
    const el = at("sun.sun", "elevation") ?? 0, w = st(E.wetter) || "", nass = st(E.regen) === "raining";
    const tl = Math.max(0, Math.min(1, (el + 1) / 7)).toFixed(2); this._op("tag", tl); const dk = Math.max(0, Math.min(1, (1 - el) / 4)), lan = (nm) => { const l = this.c.lichter.find((x) => x[0] === nm); return l && st(l[1]) === "on" ? 1 : 0; };
    for (const [k, nm] of [["p", "Gartentreppe"], ["h", "Gartenhaus"], ["s", "Strahler"]]) { const a = lan(nm); this._op("al" + k, (a * dk).toFixed(2)); this._op("as" + k, (a * Math.max(.4, dk)).toFixed(2)); }
    this._op("kd", 1 - lan("Kellerlicht")); this._op("kh", lan("Kellerlicht")); this._op("bd", ((1 - lan("Bad")) * dk).toFixed(2)); this._op("bh", (lan("Bad") * Math.max(.5, dk)).toFixed(2)); this._op("nacht", Math.max(0, Math.min(1, (-3 - el) / 6)).toFixed(2));
    this._set("wx", /snow/.test(w) ? '<div class="voll sn1"></div><div class="voll sn2"></div>' : nass || /rain|pour/.test(w) ? '<div class="voll re"></div>' : w === "fog" ? '<div class="voll ne"></div>' : "");
    /* Räume */
    let rm = ""; const unter = [], feucht = [];
    this.c.raeume.forEach((r, i) => {
      const [x0, , y0, y1] = FL[r.platz], ist = r.ist ? n(r.ist) : at(r.klima, "current_temperature"), so = at(r.klima, "temperature"), hu = r.feuchte ? n(r.feuchte) : at(r.klima, "current_humidity");
      const vl = r.ventil ? n(r.ventil) : parseFloat(at(r.klima, "ventil_ist") ?? at(r.klima, "ventil")), ha = at(r.klima, "hvac_action"), heizt = ha ? ha === "heating" : vl > 0, win = at(r.klima, "window_open") || (r.fenster || []).some((e) => st(e) === "on"), aus = st(r.klima) === "off", lu = hu > 65, kalt = so - ist >= 1;
      if (kalt && !r.nebenraum) unter.push(r.name); if (lu) feucht.push(r.kurz || r.name);
      this._op("rh" + i, heizt && !win ? 1 : 0); this._op("rhd" + i, heizt && !win ? tl : 0);
      const rand = win ? "#ff9e8a" : heizt ? O : "rgba(232,204,140,.6)";
      const z = win ? ic("window-open-variant", 18, "#ffb3a3") : heizt ? `<span style="font-size:13px;letter-spacing:0;color:#ffc27a">${vl > 0 ? Math.round(vl) + " %" : "öffnet"}</span>${FL[r.platz][1] - x0 < 150 ? "" : ic("fire", 17, O)}` : aus ? '<span style="font-size:13px;letter-spacing:0;color:#d7c9ad">Aus</span>' : ic("check", 17, G);
      rm += `<div class="tp k" data-a="heizung" style="left:${x0 + 9}px;top:${y0 + (y0 < 300 ? 8 : 6)}px;border-color:${rand}"><div class="z"${heizt ? ' style="color:#ff6a58"' : ""}>${F(ist)}°${z}</div><div class="n">${esc(r.name)}<em style="color:${lu ? "#ff6a58" : "#fff"}">${ic("water", 13, BL)}${hu == null || isNaN(hu) ? "–" : Math.round(hu)} %</em></div><div style="font-size:12px;line-height:1.2;font-weight:400;color:#d6caaa">${win ? '<span style="color:#ffb3a3;font-weight:600">Fenster offen</span>' : `Soll ${F(so)}°`}</div></div>`;
      if (win) rm += FO(FL[r.platz][1] - 58, y1 - 52, 50, 43, el > 0);
    });
    this._set("rm", rm);
    /* Fenster, Bewegung */
    const fo = this.c.fenster.filter((f) => st(f[0]) === "on"), fl = E.flur_og;
    const bew = (e) => { const z = st(e); return !S[e] || z === "unavailable" || z === "unknown" ? "offline" : z === "on" ? '<span style="color:#ff6a58;font-weight:600">erkannt!</span>' : "frei, " + seit(S[e].last_changed); };
    const pcf = this.c.fenster.find((f) => f[1] === "PC-Zimmer"), pco = pcf && st(pcf[0]) === "on";
    this._set("dach", (pco ? FO(660, 163, 68, 54, el > 0) : "") + (fo.length ? `<div class="tp k" data-a="fenster" style="left:640px;transform:translateX(-50%);top:116px;max-width:190px;background:rgba(112,34,24,.92);border-color:#ff9e8a"><div class="z" style="font-size:16px;letter-spacing:0">${fo.length} Fenster offen${ic("window-open-variant", 17, "#ffc2b5")}</div><div class="n"><span style="overflow:hidden;text-overflow:ellipsis">${esc(fo.map((f) => f[1]).join(", "))}</span>${fo.length === 1 ? `<i style="color:#ffd3c8">seit ${seit(S[fo[0][0]].last_changed)}</i>` : ""}</div></div>` : `<div class="tp k" data-a="fenster" style="left:640px;transform:translateX(-50%);top:122px"><div class="z" style="font-size:16px;letter-spacing:0">${this.c.fenster.some((f) => ["on", "off"].includes(st(f[0]))) ? "Alle Fenster zu" + ic("window-closed-variant", 17, G) : "Fenster: keine Daten"}</div></div>`) + `<div class="st k" data-a="i:${fl}" style="left:640px;transform:translateX(-50%);top:229px"><b>Flur OG Bewegung</b>${bew(fl)}</div>`);
    /* Heizraum */
    const k = n(E.kessel), kt = n(E.kessel_trend), v = n(E.vorlauf), vt = n(E.vorlauf_trend), gas = !!E.quelle && /gas/i.test(st(E.quelle) || ""), holz = st(E.holz) === "nachlegen" && !gas;
    const ks = k >= 71 && !holz ? "aufgeheizt" : kt >= 0.5 ? "heizt auf" : holz ? "Holz nachlegen!" : kt < -0.5 ? "↓ " + F(-kt) + " K/h" : "stabil", vs = v >= 58 && Math.abs(vt) < 2 ? "konstant" : isNaN(vt) ? "" : vt < -0.5 ? "↓ " + F(-vt) + " K/h" : vt > 0.5 ? "↑ " + F(vt) + " K/h" : "stabil";
    this._op("glut", k >= 45 || kt >= 2 ? 1 : 0);
    /* Schornstein: raucht, wenn der Holzvergaser brennt */
    const ab = E.abgas ? n(E.abgas) : NaN, brennt = !isNaN(ab) ? ab >= (this.c.abgas_ab || 60) : !gas && (k >= 45 || kt >= 2), hl = tl > .5, sf = hl ? ["#b9785c", "#8d5641", "#d9d3c8", "#a8a196"] : ["#4d3128", "#33201a", "#5e594f", "#3d3932"];
    this._set("sc", `<svg style="position:absolute;left:0;top:0;width:1280px;height:800px;overflow:visible"><defs><filter id="rw" x="-60%" y="-60%" width="220%" height="220%"><feGaussianBlur stdDeviation="2.2"/></filter><clipPath id="sk1"><path d="M446 114H472V141L446 155Z"/></clipPath></defs>${brennt ? [0, 1, 2, 3, 4, 5].map((q) => `<circle class="ra" cx="${457 + (q % 2) * 5}" cy="104" r="7.5" fill="${hl ? "#f1f1ef" : "#a9a5a0"}" filter="url(#rw)" style="animation-delay:-${q}s"/>`).join("") : ""}
<path d="M446 114H472V141L446 155Z" fill="${sf[0]}"/><path d="M465 114H472V141L465 145Z" fill="${sf[1]}"/><g clip-path="url(#sk1)" stroke="${sf[1]}" stroke-width="1" opacity=".8">${[120, 126, 132, 138, 144, 150].map((y, i) => `<path d="M446 ${y}H472M${i % 2 ? 452 : 456} ${y - 6}v6M${i % 2 ? 462 : 467} ${y - 6}v6"/>`).join("")}</g><rect x="443" y="109" width="32" height="6" rx="1.5" fill="${sf[2]}"/><path d="M475 109v6h-8v-6z" fill="${sf[3]}"/><rect x="452" y="104" width="14" height="6" rx="1" fill="${sf[3]}"/>${brennt ? '<ellipse cx="459" cy="104.5" rx="6" ry="1.8" fill="#ff8a3a" opacity=".8"/>' : ""}</svg>`);
    let hz = { big: "–" }; try { hz = (this._hj ||= new Function("states", this.c.holz_js))(S) || hz; } catch (e) { hz = { big: "–" }; }
    const wa = st(E.wasser) === "on", ti = (x, y, a, t, i, c, nm, z = "", g = "") => `<div class="tp k" data-a="${a}" style="left:${x}px;top:${y}px;${g}"><div class="z"${i[1] ? "" : ' style="font-size:17px;letter-spacing:-.1px"'}>${t}${ic(i[0], 17, c)}</div><div class="n">${nm}${z ? `<i>${z}</i>` : ""}</div></div>`;
    this._set("ke", ti(412, 572, "i:" + E.kessel, isNaN(k) ? "–" : Math.round(k) + "°", ["campfire", 1], kt >= 0.5 ? O : "#d9b98a", "Kessel", ks) + ti(530, 622, "i:" + E.vorlauf, F(v) + "°", ["radiator", 1], O, "Vorlauf", vs, "border-color:#f2b160;") + ti(645, 574, "i:" + E.holz, esc(hz.big), ["fire"], hz.red ? "#ff7a68" : O, "Holz-Assistent", gas ? "Gas heizt" : "", "left:auto;right:514px;" + (hz.red ? "border-color:#ff7a68;" : "")) + ti(774, 572, "wasser", wa ? "Wasser!" : "Trocken", [wa ? "water-alert" : "water-off-outline"], wa ? "#ff7a68" : G, "Waschküche", "", wa ? "background:rgba(112,34,24,.94);border-color:#ff7a68;" : "") + `<div class="st" style="left:640px;transform:translateX(-50%);top:546px"><span class="r k" data-a="i:${E.keller[0]}" style="gap:7px"><b>Keller Bewegung</b>${bew(E.keller[0])}</span><span style="color:#8d7c58">|</span><span class="r k" data-a="i:${E.keller[1]}" style="gap:7px"><b>Präsenz</b>${bew(E.keller[1])}</span></div>`);
    /* Meldungen */
    const mt = this.c.muell.map((m) => [m[0], n(m[1]), m[2]]), heute = mt.filter((m) => m[1] === 0).map((m) => m[0]), mo = mt.filter((m) => m[1] === 1).map((m) => m[0]);
    const chip = (t, i, c, rot) => `<span class="gl ch"${rot ? ' style="border-color:#ff9e8a"' : ""}>${ic(i, 15, c)}${esc(t)}</span>`;
    const cl = [unter.length ? chip(unter.length > 1 ? unter.length + " Räume kühl" : unter[0] + " kühl", "thermometer-low", R, 1) : chip("Heizung auf Soll", "check-circle", G)];
    let zus = ""; if (holz) zus = chip("Holz nachlegen", "fire", R, 1); else if (heute.length) zus = chip("Heute " + heute.join(", "), "trash-can-outline", R, 1); else if (mo.length) zus = chip("Morgen " + mo.join(", "), "trash-can-outline", O); else if (st(E.starkregen) === "ja") zus = chip("Starkregen in der Nähe", "weather-pouring", BL, 1);
    this._set("ci", cl[0] + `<span class="gl ch gold k" data-a="bericht">${ic("account-voice", 15, "#17110a")}Lagebericht</span>` + zus);
    const dr = mt.map((m, i) => [...m, i]).filter((m) => m[1] <= 1 && m[1] >= 0), jt = dr.filter((m) => m[1] === 0), sg = jt.length ? jt : dr, bi = this.c.bild + "tag_b2.svg?v=" + (this.c.bv || V);
    const licht = dr.map(([, d, c, i]) => { const x = 56.5 + i * 61 - 43; return `<div class="tl${d ? "" : " an"}" style="left:${x}px;background:url(${bi}) ${-220 - x}px ${-80 - 436}px/1720px 960px no-repeat;filter:brightness(1.3) saturate(1.25);-webkit-mask:radial-gradient(ellipse 50% 52% at 50% 50%,#000 62%,transparent);mask:radial-gradient(ellipse 50% 52% at 50% 50%,#000 62%,transparent)"></div>`; }).join("");
    const schild = sg.length ? `<div class="ts${sg.length > 1 ? " mz" : ""}" style="left:${sg.length > 1 ? 146 : Math.max(87, 56.5 + sg[0][3] * 61)}px;background:${sg[0][2]};border-color:${sg[0][2]}">${ic("trash-can", 16, "#17110a")}${esc(sg.map((m) => m[0]).join(" + "))} ${sg[0][1] ? "morgen" : "heute"}!</div>` : "";
    this._set("mu", licht + schild + mt.map(([nm, d, c], i) => `<div class="a c" style="left:${26 + i * 61}px;top:548px;width:61px;align-items:center;line-height:1.15${dr.length && !(d <= 1) ? ";opacity:.6" : ""}"><span style="font-size:14px;font-weight:600;color:${c}">${esc(nm)}</span><span class="s" style="font-size:12.5px;${d <= 1 ? "background:" + c + ";color:#17110a;font-weight:600;border-radius:8px;padding:1px 7px" : ""}">${isNaN(d) ? "fehlt" : d === 0 ? "heute" : d === 1 ? "morgen" : d + " Tage"}</span></div>`).join(""));
    const zl = (i, c, t, u, a, l = 1) => `<div class="r ${l ? "ln" : ""} ${a ? "k" : ""}" ${a ? `data-a="${a}"` : ""} style="gap:11px;flex:1;min-height:0">${ic(i, 22, c)}<div style="min-width:0"><div class="t15">${t}</div><div class="s">${u}</div></div></div>`;
    const WN = { yellow: ["Gelbe Wetterwarnung", "#ffd35a"], orange: ["Orange Wetterwarnung", "#ffa040"], red: ["Rote Wetterwarnung", "#ff5a4a"] }, ws = WN[st(E.warnung)], vw = WN[st(E.vorwarnung)], ty = { wind: "Sturm", storm: "Sturm", rain: "Starkregen", snow: "Schnee", black_ice: "Glatteis", thunderstorm: "Gewitter", heat: "Hitze", cold: "Kälte" };
    this._set("hi", zl("water-percent", feucht.length ? "#ff9f90" : BL, feucht.length > 2 ? feucht.length + " Räume lüften" : feucht.length ? "Lüften: " + esc(feucht.join(", ")) : "Luftfeuchte gut", feucht.length > 2 ? esc(feucht.join(", ")) : feucht.length ? "Luft zu feucht" : "in allen Räumen", "", 0)
      + (ws ? zl("weather-lightning-rainy", ws[1], ws[0], (ty[at(E.warnung, "type")] || "Unwetter") + " bis " + uhr(at(E.warnung, "end")), "wetter") : vw ? zl("alert-outline", vw[1], "Vorwarnung", ty[at(E.vorwarnung, "type")] || "Unwetter", "wetter") : zl("check-circle-outline", G, "Keine Wetterwarnung", "GeoSphere", "wetter"))
      + zl("desktop-classic", n(E.pc_temp) >= 75 ? "#ffb27a" : "#e3c98f", `Mini-PC ${isNaN(n(E.pc_temp)) ? "–" : Math.round(n(E.pc_temp))} °C`, `CPU ${F(n(E.pc_cpu), 0)} %, RAM ${F(n(E.pc_ram), 0)} %`, "i:" + E.pc_temp));
    /* Wetter */
    const rg = nass ? "Regen" : st(E.regen) === "none" ? "Trocken" : "Regensensor ?", rz = /^Regen ab/.test(st(E.regen_ab) || "") && !nass ? st(E.regen_ab).replace("Regen ab ca. ", "Regen ab ") : rg + (S[E.regen] && rg !== "Regensensor ?" ? ", " + seit(S[E.regen].last_changed) : "");
    this._set("we", `<div class="r sb"><div class="r" style="gap:8px"><span style="font-size:37px;font-weight:400;letter-spacing:-1.5px;line-height:1">${F(n(E.aussen))}°</span>${ic(WI[w] || "weather-cloudy", 27, "#f3ecdc")}</div><div class="c" style="gap:2px"><span class="s r" style="gap:5px">${ic("weather-sunset-up", 17)}${uhr(at("sun.sun", "next_rising"))}</span><span class="s r" style="gap:5px">${ic("weather-sunset-down", 17)}${uhr(at("sun.sun", "next_setting"))}</span></div></div><div class="r sb"><span class="s">${WT[w] || ""}, außen</span><span class="s">${esc(rz)}</span></div><div class="r sb ln" style="padding-top:6px">${(this._fc || []).slice(0, 5).map((f) => `<div class="c" style="align-items:center;gap:1px"><span class="s">${TG[new Date(f.datetime).getDay()]}</span>${ic(WI[f.condition] || "weather-cloudy", 18, "#f3ecdc")}<span style="font-size:14px">${F(f.temperature)}°</span><span class="s">${F(f.templow)}°</span></div>`).join("")}</div>`);
    /* Kamera auf dem Gartenhaus */
    if (E.person) { const pe = E.person.some((e) => st(e) === "on"), kc = pe ? "#ff5a46" : "#7ee0a0", kl = pe ? "255,90,70" : "150,215,255";
      this._set("kz", `<svg style="position:absolute;left:0;top:0;width:1280px;height:800px;overflow:visible"><defs><linearGradient id="kk" x1="0" y1="0" x2="1" y2=".55"><stop offset="0" stop-color="rgba(${kl},.5)"/><stop offset="1" stop-color="rgba(${kl},0)"/></linearGradient><linearGradient id="kg" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fbfaf6"/><stop offset="1" stop-color="#a9a69e"/></linearGradient></defs>
<g class="sw"><path d="M1212 343L1345 392L1300 492Z" fill="url(#kk)"/></g><path d="M1190 324V231" stroke="${kc}" stroke-opacity=".45" stroke-width="2" stroke-dasharray="2 6" stroke-linecap="round"/>${[0, 1].map((q) => `<circle r="3" fill="${kc}"><animateMotion dur="2.4s" begin="-${q * 1.2}s" repeatCount="indefinite" path="M1190 324V231"/></circle>`).join("")}
<path d="M1190 368V346" stroke="#cfcac0" stroke-width="4" stroke-linecap="round"/><path d="M1181 370h18" stroke="#8d887e" stroke-width="4" stroke-linecap="round"/><g class="sw"><rect x="1171" y="325" width="38" height="18" rx="7" fill="url(#kg)" transform="rotate(16 1190 334)"/><path d="M1169 322l40 11" stroke="#e9e6de" stroke-width="4" stroke-linecap="round"/><circle cx="1206" cy="339" r="6.6" fill="#14181d"/><circle cx="1207" cy="339" r="3" fill="#3f7fb8"/><circle cx="1208.2" cy="337.6" r="1.1" fill="#fff"/><circle class="ld" cx="1180" cy="331" r="2.4" fill="${kc}" style="filter:drop-shadow(0 0 4px ${kc})"/></g><rect class="k" data-a="kamera" x="1160" y="312" width="60" height="60" fill="transparent" style="pointer-events:auto"/></svg>`);
      this._set("cb", `<i class="ld" style="width:8px;height:8px;border-radius:50%;background:${kc}"></i>${pe ? '<span style="color:#ffb3a3">Person im Garten</span>' : "Alles ruhig"}`);
      const ck = this.shadowRoot.getElementById("cam"); if (ck) { ck.style.borderColor = pe ? "#ff5a46" : ""; ck.style.boxShadow = pe ? "0 0 18px rgba(255,80,60,.7)" : ""; } }
    /* Stromfluss */
    const W = (e) => { const x = n(e); return isNaN(x) ? 0 : Math.max(0, x); }, kw = (x) => x >= 1000 ? F(x / 1000) + " kW" : Math.round(x) + " W", so_ = W(E.solar), la = W(E.lade), en = W(E.entlade), ei = W(E.einspeisung), ne = W(E.netz), so2 = n(E.soc), ah = Math.max(en, so_ - la), hv = isNaN(n(E.haus)) ? ne + ah : W(E.haus);
    const weg = (d, c, p, um) => { const a = p > 15, t = p > 3000 ? 1.4 : p > 1000 ? 2 : p > 300 ? 2.8 : 4; return `<path d="${d}" fill="none" stroke="${c}" stroke-opacity="${a ? .55 : .2}" stroke-width="3" stroke-linejoin="round"/>` + (a ? [0, 1, 2].map((q) => `<circle r="4.2" fill="${c}" style="filter:drop-shadow(0 0 5px ${c})"><animateMotion dur="${t}s" begin="-${(q * t / 3).toFixed(2)}s" repeatCount="indefinite" path="${d}"${um ? ' keyPoints="1;0" keyTimes="0;1" calcMode="linear"' : ""}/></circle>`).join("") : ""); };
    if (E.solar) { const cn = ei > 15 ? G : "#7fb4f5";
      this._set("fl", `<svg style="position:absolute;left:0;top:0;width:1280px;height:800px;overflow:visible">${weg("M1112 428V552", "#ffd35a", so_)}${weg("M1072 561H966V590", "#8fd39a", ah)}${weg("M1244 540V581H978V590", cn, Math.max(ne, ei), ei > 15)}
<defs><linearGradient id="sk" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#c9ccc8"/><stop offset=".75" stop-color="#a5aaa6"/><stop offset="1" stop-color="#7d827e"/></linearGradient><linearGradient id="sv" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#e9e7e1"/><stop offset="1" stop-color="#bdbab1"/></linearGradient></defs>
<g opacity="${(1 - .5 * (1 - tl) * (el < 0 ? 1 : .6)).toFixed(2)}"><rect x="1222" y="538" width="42" height="7" rx="1.5" fill="#6f716c"/><rect x="1224" y="494" width="38" height="45" rx="2" fill="url(#sk)"/><path d="M1221 495l3-5h38l3 5z" fill="#d9dbd7"/><path d="M1243 497v40" stroke="#6b706c" stroke-width="1"/><path d="M1228 501h11M1228 504h11M1247 501h11M1247 504h11" stroke="#747975" stroke-width="1.2"/><rect x="1240" y="517" width="2" height="6" rx="1" fill="#3f4340"/><path d="M1252.5 511l6.5 11h-13z" fill="#ffd021" stroke="#1b1b1b" stroke-width="1" stroke-linejoin="round"/><path d="M1253.4 514l-2.4 4h1.8l-1 3 2.8-4.200h-1.800z" fill="#1b1b1b"/></g><circle class="ld" cx="1231" cy="531" r="2" fill="${cn}" style="filter:drop-shadow(0 0 4px ${cn})"/>
<g><rect x="946" y="590" width="52" height="62" rx="3" fill="url(#sv)" stroke="#77736a" stroke-width="1"/><rect x="950" y="594" width="44" height="15" rx="2" fill="#0e1512"/><text x="972" y="605.500" text-anchor="middle" font-size="10.500" font-weight="700" fill="#9ff0b4" font-family="Inter,sans-serif">${kw(hv)}</text>${[0, 1].map((z) => [0, 1, 2, 3, 4, 5].map((q) => `<rect x="${951 + q * 7.2}" y="${613 + z * 15}" width="6" height="12" rx="1" fill="#f7f6f2" stroke="#8d897f" stroke-width=".6"/><rect x="${952.6 + q * 7.2}" y="${615 + z * 15}" width="2.800" height="5" rx=".6" fill="${q + z * 6 < Math.min(12, Math.ceil(hv / 500)) ? "#ff9d3c" : "#3b3f45"}"/>`).join("")).join("")}<path d="M951 647h42" stroke="#8d897f" stroke-width="1"/></g></svg>`);
      this._set("fk", `<div class="fc k" data-a="solar" style="left:1112px;top:372px;transform:translateX(-50%);border-color:#ffd35a">${ic("solar-power-variant", 15, "#ffd35a")}${kw(so_)}</div><div class="fc k" data-a="i:${E.soc}" style="left:1112px;top:549px;transform:translateX(-50%);border-color:#8fd39a">${ic(la > 15 ? "battery-charging" : "battery", 15, G)}${isNaN(so2) ? "–" : Math.round(so2) + " %"}</div><div class="fc k" data-a="${this.c.tap.strom ? "strom" : "i:" + E.netz}" style="right:22px;top:549px;border-color:${cn}">${ic("transmission-tower", 15, cn)}${kw(Math.max(ne, ei))}</div><div class="a k" data-a="i:${E.haus || E.netz}" style="left:944px;top:588px;width:56px;height:66px"></div>`); }
    /* Strom, Solar */
    const p = n(E.strom), du = st(E.dusche) === "on" && p >= 8000;
    const L = this.c.steckdosen?.liste || [], an = L.filter((x) => st(x[1]) === "on"), ww = an.reduce((a, x) => a + (x[2] && !isNaN(n(x[2])) ? n(x[2]) : 0), 0), pf = n(E.pflanze), du2 = pf < 25;
    this._set("so", `<div class="r k" data-a="solar" style="flex:1;gap:11px;min-height:0">${ic("solar-power-variant", 23, "#ffcf6e")}<div style="flex:1"><div class="s">Solar, kWh</div><div class="r sb"><span class="t1">${F(n(E.pv_heute))} <span class="s">heute</span></span><span class="t1">${F(n(E.pv_morgen))} <span class="s">morgen</span></span></div></div></div>${zl("power-socket-de", "#e3c98f", `${an.length} an, ${F(ww, 0)} W`, "Steckdosen", "steck")}<div class="r ln k" data-a="i:${E.pflanze}" style="gap:11px;flex:1;min-height:0">${ic(du2 ? "flower-outline" : "flower", 22, du2 ? R : G)}<div class="r sb" style="flex:1"><span class="t15">Pflanze ${isNaN(pf) ? "–" : Math.round(pf)} %</span><span style="font-size:14px;color:${du2 ? R : G}">${isNaN(pf) ? "" : du2 ? "Gießen!" : "passt"}</span></div></div>`);
    this._set("li", this.c.lichter.map(([nm, e, i]) => `<div class="gl bt k ${st(e) === "on" ? "an" : ""} ${!S[e] || st(e) === "unavailable" ? "off" : ""}" data-a="t:${e}">${ic(i, 20, st(e) === "on" ? "#fff1c8" : "#e3c98f")}${esc(nm)}</div>`).join("") + `<div class="gl bt k" data-a="aus">${ic("power", 20)}Alle aus</div><div class="gl bt gold k" data-a="boost">${ic("rocket-launch-outline", 20, "#17110a")}Boost</div>`);
  }
}
if (!customElements.get("haus-3d-card")) customElements.define("haus-3d-card", Haus3dCard);
window.customCards = window.customCards || []; window.customCards.push({ type: "haus-3d-card", name: "Haus 3D", description: "Übersicht mit 3D-Haus" });
})();
