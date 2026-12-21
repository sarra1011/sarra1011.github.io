/* Shared helpers for the interactive demos. Each demo registers itself on window.Demos[slug]. */
(function () {
  const G = typeof window !== 'undefined' ? window : globalThis;
  const Demos = G.Demos = G.Demos || { core: {} };
  const U = Demos.ui = {};

  U.h = function (tag, attrs, ...kids) {
    const e = document.createElement(tag);
    for (const k in (attrs || {})) {
      const v = attrs[k];
      if (k === 'class') e.className = v;
      else if (k === 'style') e.style.cssText = v;
      else if (k === 'html') e.innerHTML = v;
      else if (k.slice(0, 2) === 'on') e.addEventListener(k.slice(2), v);
      else e.setAttribute(k, v);
    }
    kids.flat(2).forEach(c => { if (c != null && c !== false) e.append(c.nodeType ? c : document.createTextNode(String(c))); });
    return e;
  };
  const h = U.h;

  U.shell = function (root, inTitle, outTitle) {
    const inp = h('div'), out = h('div');
    root.append(h('div', { class: 'io' },
      h('div', { class: 'io-col' }, h('div', { class: 'io-h' }, '▸ ' + (inTitle || 'INPUT').toUpperCase()), inp),
      h('div', { class: 'io-arrow' }, '→'),
      h('div', { class: 'io-col out' }, h('div', { class: 'io-h' }, '◂ ' + (outTitle || 'OUTPUT').toUpperCase()), out)));
    return { inp, out };
  };

  U.slider = function (parent, o) {
    const val = h('b', null, '');
    const inp = h('input', { type: 'range', min: o.min, max: o.max, step: o.step || 1, value: o.value, 'aria-label': o.label });
    const fmt = o.fmt || (v => v);
    const upd = () => { val.textContent = fmt(+inp.value); };
    inp.addEventListener('input', () => { upd(); o.onInput && o.onInput(+inp.value); });
    upd();
    parent.append(h('div', { class: 'row' }, h('label', null, h('span', null, o.label), val), inp));
    return { get: () => +inp.value, set: v => { inp.value = v; upd(); }, el: inp };
  };

  U.chips = function (parent, items, current, onPick) {
    const wrap = h('div', { class: 'chips', style: 'margin-bottom:16px' });
    const bs = items.map(it => {
      const b = h('button', { class: 'chip' + (it.v === current ? ' on' : ''), type: 'button' }, it.l);
      b.addEventListener('click', () => { bs.forEach(x => x.classList.remove('on')); b.classList.add('on'); onPick(it.v); });
      wrap.append(b); return b;
    });
    parent.append(wrap);
    return { set: v => bs.forEach((b, i) => b.classList.toggle('on', items[i].v === v)) };
  };

  U.toggle = function (parent, label, value, onChange) {
    const d = h('div', { class: 'sw' + (value ? ' on' : ''), role: 'switch', tabindex: '0', 'aria-checked': String(!!value) }, h('i'), h('span', null, label));
    let v = !!value;
    const flip = () => { v = !v; d.classList.toggle('on', v); d.setAttribute('aria-checked', String(v)); onChange(v); };
    d.addEventListener('click', flip);
    d.addEventListener('keydown', e => { if (e.key === ' ' || e.key === 'Enter') { e.preventDefault(); flip(); } });
    parent.append(d);
    return { get: () => v, set: x => { v = !!x; d.classList.toggle('on', v); d.setAttribute('aria-checked', String(v)); } };
  };

  U.button = function (parent, label, onClick, cls) {
    const b = h('button', { class: 'btn ' + (cls || ''), type: 'button' }, label);
    b.addEventListener('click', onClick); parent.append(b); return b;
  };

  // HiDPI canvas that refits itself when its container changes size.
  U.canvas = function (parent, aspect, draw) {
    const cv = h('canvas', { class: 'cv' }); parent.append(cv);
    const o = { cv, w: 0, h: 0, c: null, draw };
    o.redraw = () => { if (!o.c) return; o.c.setTransform(1, 0, 0, 1, 0, 0); o.c.clearRect(0, 0, cv.width, cv.height); o.c.setTransform(o.dpr, 0, 0, o.dpr, 0, 0); o.draw(o.c, o.w, o.h); };
    o.fit = () => {
      const w = Math.max(220, Math.floor(cv.clientWidth || parent.clientWidth || 560));
      o.dpr = Math.min(window.devicePixelRatio || 1, 2);
      const hh = Math.round(w * aspect);
      cv.width = Math.round(w * o.dpr); cv.height = Math.round(hh * o.dpr); cv.style.height = hh + 'px';
      o.w = w; o.h = hh; o.c = cv.getContext('2d'); o.redraw();
    };
    let lw = 0;
    new ResizeObserver(() => { const w = Math.floor(cv.clientWidth); if (w > 0 && w !== lw) { lw = w; o.fit(); } }).observe(cv);
    o.fit();
    return o;
  };

  U.loop = function (el, fn) {                       // run an animation only while the element is on screen
    let on = false, last = 0;
    const io = new IntersectionObserver(es => { on = es[0].isIntersecting; if (on) { last = performance.now(); requestAnimationFrame(tick); } });
    io.observe(el);
    function tick(t) { if (!on) return; requestAnimationFrame(tick); const dt = Math.min(0.05, (t - last) / 1000); last = t; fn(dt, t / 1000); }
  };

  U.mulberry = function (a) { return function () { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; };
  U.gauss = function (R) { let u = 0, v = 0; while (!u) u = R(); v = R(); return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v); };
  U.clamp = (x, a, b) => Math.max(a, Math.min(b, x));
  U.sig = x => 1 / (1 + Math.exp(-x));

  // chart helpers
  U.grid = function (c, x, y, w, h, nx, ny) {
    c.strokeStyle = 'rgba(150,170,255,.10)'; c.lineWidth = 1; c.beginPath();
    for (let i = 0; i <= nx; i++) { const xx = x + w * i / nx; c.moveTo(xx, y); c.lineTo(xx, y + h); }
    for (let j = 0; j <= ny; j++) { const yy = y + h * j / ny; c.moveTo(x, yy); c.lineTo(x + w, yy); }
    c.stroke();
  };
  U.text = function (c, s, x, y, col, size, align) {
    c.fillStyle = col || '#98a1d1'; c.font = (size || 11) + 'px JetBrains Mono, ui-monospace, monospace'; c.textAlign = align || 'left'; c.fillText(s, x, y);
  };
  U.verdict = function (cls, title, sub) {
    return h('div', { class: 'verdict ' + cls }, h('div', null, title, sub ? h('small', null, sub) : null));
  };
  U.kv = function (pairs) {
    return h('div', { class: 'kv' }, pairs.map(p => h('div', null, p[0], h('b', null, p[1]))));
  };
})();
