/* ARES Energie – Foto-Karte mit Live-Energiefluss (Sonne, Akku, Netz).
 * Liest den Sensor "ARES Energiefluss" der Integration ARES Smart Home.
 * Eigene Bilder und Punkte lassen sich in der Karten-Konfiguration einstellen.
 */
(function () {
  const BASIS = '/ares_smart_home/bilder/';
  const IW = 1400, IH = 789;

  /* Punkte (0..1 im Bild) für die mitgelieferten Bilder: Tag, Abend, Nacht */
  const SZENEN = {
    tag: {
      bild: BASIS + 'haus-tag.jpg',
      punkt: { pv: [0.66, 0.27], akku: [0.474, 0.76], haus: [0.83, 0.62], netz: [0.65, 0.99] },
      kasten: { pv: [0.79, 0.11], akku: [0.385, 0.76], haus: [0.83, 0.65], netz: [0.78, 0.92] },
      linie: {
        sonne: [[0.857, 0.41], [0.68, 0.408], [0.492, 0.406], [0.492, 0.561]],
        akku: [[0.5, 0.66], [0.5, 0.678], [0.5, 0.696]],
        haus: [[0.508, 0.561], [0.508, 0.5], [0.83, 0.5], [0.83, 0.62]],
        hausnetz: [[0.517, 0.561], [0.517, 0.512], [0.821, 0.512], [0.821, 0.62]],
        netz: [[0.66, 1.0], [0.56, 0.935], [0.465, 0.872], [0.48, 0.83]]
      }
    },
    abend: {
      bild: BASIS + 'haus-abend.jpg',
      punkt: { pv: [0.66, 0.25], akku: [0.477, 0.735], haus: [0.815, 0.595], netz: [0.74, 0.99] },
      kasten: { pv: [0.79, 0.11], akku: [0.385, 0.735], haus: [0.815, 0.625], netz: [0.81, 0.9] },
      linie: {
        sonne: [[0.833, 0.408], [0.66, 0.405], [0.488, 0.402], [0.488, 0.545]],
        akku: [[0.49, 0.635], [0.491, 0.655], [0.493, 0.675]],
        haus: [[0.503, 0.548], [0.503, 0.475], [0.815, 0.475], [0.815, 0.595]],
        hausnetz: [[0.512, 0.548], [0.512, 0.487], [0.806, 0.487], [0.806, 0.595]],
        netz: [[0.755, 1.0], [0.6, 0.905], [0.455, 0.82], [0.505, 0.795]]
      }
    },
    nacht: {
      bild: BASIS + 'haus-nacht.jpg',
      punkt: { pv: [0.67, 0.24], akku: [0.477, 0.74], haus: [0.855, 0.6], netz: [0.635, 0.99] },
      kasten: { pv: [0.8, 0.1], akku: [0.39, 0.74], haus: [0.855, 0.63], netz: [0.76, 0.9] },
      linie: {
        sonne: [[0.878, 0.395], [0.69, 0.392], [0.496, 0.39], [0.496, 0.556]],
        akku: [[0.502, 0.643], [0.502, 0.66], [0.502, 0.678]],
        haus: [[0.512, 0.556], [0.512, 0.47], [0.855, 0.47], [0.855, 0.6]],
        hausnetz: [[0.521, 0.556], [0.521, 0.482], [0.846, 0.482], [0.846, 0.6]],
        netz: [[0.645, 1.0], [0.56, 0.92], [0.478, 0.845], [0.49, 0.808]]
      }
    }
  };
  const FARBE = { sonne: '#f5c451', akku: '#5fd39a', netz: '#ff3b30' };
  const T = {
    de: { pv: 'PV-Anlage', akku: 'Akkus', haus: 'Hausverbrauch', netz: 'Netz', laedt: 'lädt', gibt: 'gibt', ab: 'ab', voll: 'voll', ruht: 'ruht',
      reicht: 'reicht ca.', bezug: 'Bezug', keinBezug: 'kein Bezug', eigen: 'EIGENSTROM', gespart: 'gespart', heute: 'heute', fehlt: 'Sensor „ARES Energiefluss“ fehlt – bitte in ARES unter „Energie“ einrichten.' },
    en: { pv: 'Solar', akku: 'Batteries', haus: 'House', netz: 'Grid', laedt: 'charging', gibt: 'delivering', ab: '', voll: 'full', ruht: 'idle',
      reicht: 'lasts approx.', bezug: 'import', keinBezug: 'no import', eigen: 'SELF-POWERED', gespart: 'saved', heute: 'today', fehlt: 'Sensor "ARES Energy flow" is missing – set it up in ARES under "Energy".' }
  };

  function PW(w) {
    w = Math.abs(Number(w) || 0);
    return w < 999.5 ? Math.round(w) + ' W' : (w / 1000).toLocaleString(undefined, { minimumFractionDigits: 1, maximumFractionDigits: 1 }) + ' kW';
  }
  function tief(a, b) {
    if (!b) return a;
    const r = Array.isArray(a) ? a.slice() : Object.assign({}, a);
    Object.keys(b).forEach(k => { r[k] = (b[k] && typeof b[k] === 'object' && !Array.isArray(b[k])) ? tief(a[k] || {}, b[k]) : b[k]; });
    return r;
  }

  class AresEnergyCard extends HTMLElement {
    static getStubConfig() { return { entity: 'sensor.ares_smart_home_energiefluss' }; }
    setConfig(c) {
      this._c = Object.assign({ entity: 'sensor.ares_smart_home_energiefluss', fokus: 0.75, rahmen: false, hoehe: '480px' }, c || {});
      this._sz = {};
      ['tag', 'abend', 'nacht'].forEach(m => {
        const eigen = (this._c.szenen || {})[m];
        this._sz[m] = tief(SZENEN[m], eigen);
        if ((this._c.bilder || {})[m]) this._sz[m].bild = this._c.bilder[m];
      });
      this._mode = null;
    }
    getCardSize() { return 8; }
    set hass(h) {
      this._h = h;
      if (!this._r) this._bauen();
      const jetzt = Date.now();
      if (!this._t || jetzt - this._t > 2000) { this._t = jetzt; this._update(); }
    }
    _bauen() {
      const r = this._r = this.attachShadow({ mode: 'open' });
      const rahmen = this._c.rahmen;
      const M = 'linear-gradient(to right,transparent 0%,#000 9%,#000 84%,transparent 100%),linear-gradient(to bottom,transparent 0%,#000 8%,#000 86%,transparent 100%)';
      r.innerHTML = '<style>' +
        ':host{display:block;height:100%}' +
        'ha-card{display:block;position:relative;height:100%;box-sizing:border-box;min-height:' + this._c.hoehe + ';overflow:' + (rahmen ? 'hidden' : 'visible') + ';' +
        (rahmen ? 'border-radius:18px;border:1.5px solid rgba(232,204,140,.75);background:#0d0a07' : 'border:none;background:transparent;box-shadow:none') + '}' +
        '#ph{position:absolute;inset:0;overflow:hidden;' + (rahmen ? '' : '-webkit-mask-image:' + M + ';-webkit-mask-composite:source-in;mask-image:' + M + ';mask-composite:intersect') + '}' +
        '#i{position:absolute;user-select:none;pointer-events:none}' +
        'svg{position:absolute;inset:0;width:100%;height:100%;overflow:visible;pointer-events:none}' +
        '.g{fill:none;stroke-width:9;stroke-linecap:round;opacity:.35;filter:url(#bl);transition:opacity .6s}' +
        '.f{fill:none;stroke-width:3.2;stroke-linecap:round;stroke-dasharray:2 13;animation:mv 1.1s linear infinite;transition:opacity .6s}' +
        '.f.kabel{stroke-dasharray:9 7;stroke-width:3.6;stroke-linecap:butt;animation-name:mc;animation-duration:1.4s}@keyframes mc{to{stroke-dashoffset:-16}}.g.kabel{stroke-width:7;opacity:.3}' +
        '.f.rev{animation-direction:reverse}.aus{opacity:0!important}@keyframes mv{to{stroke-dashoffset:-15}}' +
        '.ld{stroke:rgba(240,220,170,.55);stroke-width:1;fill:none}.ld.gr{stroke:#5fd39a;stroke-width:2.4;stroke-dasharray:4 5;stroke-linecap:round;animation:mv 1.1s linear infinite}' +
        '.dt{animation:pl 2.2s ease-in-out infinite}@keyframes pl{50%{r:7;opacity:.45}}' +
        '#l{position:absolute;inset:0;pointer-events:none;font-family:Inter,"Segoe UI",Roboto,sans-serif}' +
        '.c{position:absolute;transform:translate(-50%,-50%);min-width:118px;background:linear-gradient(150deg,rgba(30,23,14,.86),rgba(10,8,6,.9));border:1.4px solid;border-radius:14px;padding:7px 13px 8px;color:#efe7d4;white-space:nowrap;-webkit-backdrop-filter:blur(6px);backdrop-filter:blur(6px);box-shadow:0 10px 24px rgba(0,0,0,.6)}' +
        '.c .k{font-size:10.5px;letter-spacing:.16em;color:#cdb98e;text-transform:uppercase;font-weight:600}.c .v{font-size:23px;font-weight:600;line-height:1.15}.c .s{font-size:11.5px;color:#d8ccb0}' +
        '.c .b{height:4px;border-radius:2px;background:rgba(255,255,255,.12);margin-top:5px;overflow:hidden}.c .b i{display:block;height:100%;border-radius:2px;transition:width 1s}' +
        '.c .p{display:inline-block;font-size:10px;font-weight:700;letter-spacing:.1em;padding:1px 7px;border-radius:8px;margin-top:3px;background:rgba(227,179,92,.2);color:#f0cf8a}.c.gross .v{font-size:27px}' +
        '#m{position:absolute;left:5%;top:14px;display:flex;align-items:center;gap:10px;padding:8px 16px;border-radius:20px;background:rgba(12,9,6,.78);border:1.4px solid rgba(232,204,140,.6);-webkit-backdrop-filter:blur(6px);backdrop-filter:blur(6px);box-shadow:0 8px 22px rgba(0,0,0,.55);font-size:15px;font-weight:600;color:#fbf1df;white-space:nowrap}' +
        '#m i{width:10px;height:10px;border-radius:50%;flex:none;animation:pl2 1.6s ease-in-out infinite}@keyframes pl2{50%{opacity:.35}}' +
        '#e{position:absolute;inset:0;display:none;align-items:center;justify-content:center;text-align:center;padding:20px;color:#e8775f;font:14px Inter,sans-serif}' +
        '</style><ha-card><div id="ph"><img id="i" alt=""></div><svg><defs><filter id="bl" x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation="4"/></filter></defs><g id="pg"></g><g id="dg"></g></svg>' +
        '<div id="l"><div id="m"></div></div><div id="e"></div></ha-card>';
      this._i = r.getElementById('i'); this._l = r.getElementById('l');
      const NS = 'http://www.w3.org/2000/svg', pg = r.getElementById('pg'), dg = r.getElementById('dg');
      this._p = {};
      ['sonne', 'akku', 'haus', 'hausnetz', 'netz'].forEach(k => {
        const g = document.createElementNS(NS, 'path'), f = document.createElementNS(NS, 'path');
        g.setAttribute('class', 'g' + (k === 'netz' ? ' kabel' : '')); f.setAttribute('class', 'f' + (k === 'netz' ? ' kabel' : ''));
        pg.appendChild(g); pg.appendChild(f); this._p[k] = { g, f };
      });
      this._d = {}; this._k = {};
      ['pv', 'akku', 'haus', 'netz'].forEach(k => {
        const ln = document.createElementNS(NS, 'line'); ln.setAttribute('class', k === 'akku' ? 'ld gr' : 'ld');
        const c0 = document.createElementNS(NS, 'circle'), c1 = document.createElementNS(NS, 'circle');
        c0.setAttribute('r', '4'); c1.setAttribute('r', '4'); c1.setAttribute('class', 'dt');
        dg.appendChild(ln); dg.appendChild(c1); dg.appendChild(c0); this._d[k] = { ln, c0, c1 };
        const d = document.createElement('div'); d.className = 'c' + (k === 'haus' ? ' gross' : ''); this._l.appendChild(d); this._k[k] = d;
      });
      new ResizeObserver(() => this._layout()).observe(this);
      this._i.onload = () => this._layout();
    }
    _P(p) { return [this._ox + p[0] * this._dw, this._oy + p[1] * this._dh]; }
    _layout() {
      const W = this.clientWidth, H = this.clientHeight; if (!W || !H || !this._s) return;
      const sc = Math.max(W / IW, H / IH); this._dw = IW * sc; this._dh = IH * sc;
      this._ox = (W - this._dw) * this._c.fokus; this._oy = (H - this._dh) * 0.5; this._W = W; this._H = H;
      Object.assign(this._i.style, { left: this._ox + 'px', top: this._oy + 'px', width: this._dw + 'px', height: this._dh + 'px' });
      Object.keys(this._p).forEach(k => {
        const pts = (this._s.linie[k] || []).map(q => this._P(q)); if (pts.length < 2) return;
        const d = pts.length > 3 || pts.length === 2 ? 'M' + pts.map(q => q[0].toFixed(1) + ' ' + q[1].toFixed(1)).join(' L')
          : 'M' + pts[0].join(' ') + ' Q' + pts[1].join(' ') + ' ' + pts[2].join(' ');
        this._p[k].g.setAttribute('d', d); this._p[k].f.setAttribute('d', d);
      });
      this._platz();
    }
    _platz() {
      if (!this._dw) return;
      Object.keys(this._d).forEach(k => {
        const p = this._P(this._s.punkt[k]), el = this._k[k], w = el.offsetWidth || 130, h = el.offsetHeight || 60;
        const c = this._P(this._s.kasten[k]);
        c[0] = Math.max(w / 2 + 8, Math.min(this._W - w / 2 - 8, c[0]));
        c[1] = Math.max(h / 2 + 8, Math.min(this._H - h / 2 - 8, c[1]));
        el.style.left = c[0] + 'px'; el.style.top = c[1] + 'px';
        const d = this._d[k];
        [d.c0, d.c1].forEach(x => { x.setAttribute('cx', p[0]); x.setAttribute('cy', p[1]); });
        d.ln.setAttribute('x1', p[0]); d.ln.setAttribute('y1', p[1]); d.ln.setAttribute('x2', c[0]); d.ln.setAttribute('y2', c[1]);
      });
    }
    _fluss(k, an, col, rev) {
      const p = this._p[k];
      [p.g, p.f].forEach(x => { x.setAttribute('stroke', col); x.classList.toggle('aus', !an); });
      p.f.classList.toggle('rev', !!rev);
    }
    _kasten(k, titel, wert, unter, col, balken, extra) {
      const html = '<div class="k">' + titel + '</div><div class="v" style="color:' + col + '">' + wert + '</div>' +
        (unter ? '<div class="s">' + unter + '</div>' : '') + (extra || '') +
        (balken != null ? '<div class="b"><i style="width:' + Math.max(2, Math.min(100, balken)) + '%;background:' + col + '"></i></div>' : '');
      const el = this._k[k]; if (el._h !== html) { el._h = html; el.innerHTML = html; }
      el.style.borderColor = col + 'bb';
      this._d[k].c0.setAttribute('fill', col); this._d[k].c1.setAttribute('fill', col);
    }
    _update() {
      const h = this._h; if (!h || !this._r) return;
      const L = T[String(h.language || 'de').startsWith('de') ? 'de' : 'en'];
      const st = h.states[this._c.entity], e = this._r.getElementById('e');
      if (!st) { e.style.display = 'flex'; e.textContent = L.fehlt; return; }
      e.style.display = 'none';
      const a = st.attributes;
      const el = ((h.states['sun.sun'] || {}).attributes || {}).elevation;
      const mode = el == null ? 'tag' : el > 10 ? 'tag' : el > -5 ? 'abend' : 'nacht';
      if (this._mode !== mode) { this._mode = mode; this._s = this._sz[mode]; this._i.src = this._s.bild; this._layout(); }
      const sonne = a.sonne_w || 0, laden = a.laden_w || 0, ent = a.entladen_w || 0, wr = a.wechselrichter_w || 0;
      const bezug = !!a.netzbezug, soc = a.akku_soc;
      const sc = soc == null ? '#8a8170' : soc < 20 ? '#e8775f' : soc < 40 ? '#e8b54d' : FARBE.akku;
      const loc = h.locale && h.locale.language || h.language || undefined;
      const geld = (a.ersparnis_heute || 0).toLocaleString(loc, { minimumFractionDigits: 2, maximumFractionDigits: 2 });

      this._kasten('pv', L.pv, PW(sonne), '', FARBE.sonne, sonne / 20);
      this._kasten('akku', L.akku, soc == null ? '–' : soc + ' %',
        laden > 5 ? L.laedt + ' ' + PW(laden) : ent > 5 ? L.gibt + ' ' + PW(ent) + (L.ab ? ' ' + L.ab : '') : (soc >= 98 ? L.voll : L.ruht),
        sc, soc, a.akku_nutzbar_kwh > 0.05 ? '<div class="s">' + L.reicht + ' ' + a.akku_reichweite_text + '</div>' : '');
      this._kasten('haus', L.haus, PW(a.haus_w), '', '#fbf1df', null,
        '<span class="p">' + (a.eigenstrom_prozent ?? 100) + ' % ' + L.eigen + '</span><div class="s" style="margin-top:3px">' + L.heute + ' <b style="color:#5fd39a">' + geld + ' €</b> ' + L.gespart + '</div>');
      this._kasten('netz', L.netz, bezug ? PW(a.netz_w) : '0 W', bezug ? L.bezug : L.keinBezug, '#ff8a6a', null);

      const quelle = (ent > 5 && ent >= sonne) ? FARBE.akku : FARBE.sonne;
      this._fluss('sonne', sonne > 5, FARBE.sonne, false);
      this._fluss('akku', laden > 5 || ent > 5, FARBE.akku, !(laden > 5));
      this._fluss('haus', wr > 5, quelle, false);
      this._fluss('hausnetz', bezug && wr > 5, FARBE.netz, false);
      this._fluss('netz', bezug, FARBE.netz, false);

      const mc = { sonne_netz: '#ff8a6a', akku_netz: '#ff8a6a', netz: '#ff5a4a', akku: FARBE.akku, sonne_akku: FARBE.akku, ruhig: '#cdb98e' }[a.status] || FARBE.sonne;
      const m = this._r.getElementById('m'), mh = '<i style="background:' + mc + ';box-shadow:0 0 10px ' + mc + '"></i>' + st.state;
      if (m._h !== mh) { m._h = mh; m.innerHTML = mh; }
      this._platz();
    }
  }
  if (!customElements.get('ares-energy-card')) customElements.define('ares-energy-card', AresEnergyCard);
  window.customCards = window.customCards || [];
  if (!window.customCards.find(c => c.type === 'ares-energy-card')) {
    window.customCards.push({ type: 'ares-energy-card', name: 'ARES Energie', description: 'Hausfoto mit Live-Energiefluss: Sonne, Akku und Netz (ARES Smart Home).', preview: false });
  }
})();
