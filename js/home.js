/* Home page: builds the voyage (planets + quotes), HUD, dots, parallax. */
(function () {
  const $ = (s, r) => (r || document).querySelector(s);
  const reduce = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;
  function h(tag, attrs, ...kids) {
    const e = document.createElement(tag);
    for (const k in (attrs || {})) { const v = attrs[k]; if (k === 'class') e.className = v; else if (k === 'html') e.innerHTML = v; else e.setAttribute(k, v); }
    kids.flat().forEach(c => { if (c != null && c !== false) e.append(c.nodeType ? c : document.createTextNode(c)); });
    return e;
  }

  // hero name, letter by letter
  const nm = $('#name'); let idx = 0;
  ['Sarra', 'Bahlous'].forEach((w, wi) => {
    const line = h('span', { style: 'display:block' + (wi ? ';margin-left:.35em' : '') });
    w.split('').forEach(c => { const s = h('span', { class: 'ch grad', style: `--i:${idx++}` }, c); line.append(s); });
    nm.append(line);
  });

  // the sun
  if (window.Planets && Planets.ok) {
    const sun = Planets.add($('#sun'), { type: 6, c1: '#ff9a2e', c2: '#d4320c', c3: '#000', atm: '#ff7a30', tilt: 0.1, spin: 0.05, seed: 2.5 }, { hoverEl: false, ext: 3.4 });
  }

  const V = $('#voyage');
  const sizes = [[34, 480], [30, 400], [36, 500], [28, 380], [33, 430], [27, 350], [31, 410], [35, 470], [26, 340], [34, 440], [32, 420]];
  const stops = [];

  function quote(q) {
    return h('section', { class: 'quote' }, h('div', null, h('p', null, q.text), q.by ? h('cite', null, '— ' + q.by) : null));
  }

  function stop(p, i) {
    const side = i % 2 ? 'left' : 'right';
    const [vw, px] = sizes[i % sizes.length];
    const slot = h('div', { class: 'slot', tabindex: '0', role: 'link', 'aria-label': 'Open ' + p.name, style: `--d:clamp(210px,${vw}vw,${px}px)` }, h('div', { class: 'orbit' }));
    const fl = h('div', { class: 'float' }, slot);
    const st = p.status.match(/Complet|Publish/i) ? 'done' : p.status.match(/Concept/i) ? 'idea' : 'live';
    const panel = h('div', { class: 'panel rv' },
      h('div', { class: 'kicker' }, `Planet ${String(p.n).padStart(2, '0')} · ${p.code}`),
      h('h2', null, p.name),
      h('p', { class: 'tagline' }, p.tagline),
      h('div', { class: 'chips' }, p.tech.slice(0, 4).map(t => h('span', { class: 'chip' }, t))),
      h('a', { class: 'btn', href: `project.html?p=${p.slug}`, 'data-warp': '' }, 'Land on this planet', h('span', null, '→'))
    );
    const sec = h('section', { class: `stop ${side}`, id: p.slug }, h('div', { class: 'pcol' }, fl), panel);
    const go = (e) => { if (e) e.preventDefault(); Site.warpTo(`project.html?p=${p.slug}`, slot); };
    slot.addEventListener('click', go);
    slot.addEventListener('keydown', e => { if (e.key === 'Enter' || e.key === ' ') go(e); });
    panel.querySelector('a').addEventListener('click', go);
    stops.push({ sec, fl, slot, p, depth: 0.1 + (i % 3) * 0.04 });
    if (window.Planets && Planets.ok) Planets.add(slot, p.look);
    return sec;
  }

  const PN = PROJECTS.length;
  const order = [{ q: 0 }, 'firmware', 'kepler', 'voice', { q: 1 }, 'hydrowatch', 'twin', { q: 2 }, 'soc', 'quantum', 'retina'];
  let pi = 0;
  order.forEach(o => {
    if (typeof o === 'string') { const p = PROJECTS.find(x => x.slug === o); V.append(stop(p, pi++)); }
    else V.append(quote(QUOTES[o.q]));
  });

  // the uncharted planet + finale
  const nextSlot = h('div', { class: 'slot', style: '--d:clamp(200px,28vw,380px)' });
  const nextPanel = h('div', { class: 'panel rv' },
    h('div', { class: 'kicker' }, 'Planet ' + String(PN + 1).padStart(2, '0') + ' · ' + NEXT_PLANET.code, h('span', { class: 'st idea' }, 'Uncharted')),
    h('h2', null, NEXT_PLANET.name), h('p', { class: 'tagline' }, NEXT_PLANET.tagline),
    h('p', { class: 'dim' }, 'The next mission is still being plotted.'));
  const nextSec = h('section', { class: 'stop left', id: 'next' }, h('div', { class: 'pcol' }, h('div', { class: 'float' }, nextSlot)), nextPanel);
  stops.push({ sec: nextSec, fl: nextSlot.parentElement, slot: nextSlot, depth: .12 });
  if (window.Planets && Planets.ok) Planets.add(nextSlot, NEXT_PLANET.look, { hoverEl: false });
  V.append(nextSec);

  V.append(h('section', { class: 'finale' },
    h('div', { class: 'kicker rv' }, 'End of the map, for now'),
    h('h2', { class: 'rv grad', style: '--d:.1s' }, 'The next planet has no name yet.'),
    h('p', { class: 'rv', style: '--d:.2s' }, 'If you are building something where machines have to listen, to sensors, signals or people, let us talk.'),
    h('div', { class: 'rv', style: '--d:.3s;display:flex;gap:14px;flex-wrap:wrap;justify-content:center' },
      h('a', { class: 'btn', href: 'contact.html' }, 'Open a channel →'),
      h('a', { class: 'btn ghost', href: 'projects.html' }, 'See all projects'),
      h('a', { class: 'btn ghost', href: 'projects.html#side' }, 'Side orbits'),
      h('a', { class: 'btn ghost', href: 'cv.html' }, 'Read my résumé'),
      h('a', { class: 'btn ghost', href: 'about.html' }, 'My journey'))));
  observeReveal(V);
  initQuotes();

  // dots
  const dots = $('#dots');
  const dl = stops.filter(s => s.p).map(s => {
    const a = h('a', { href: '#' + s.p.slug, 'aria-label': s.p.name }, h('span', null, s.p.name));
    a.addEventListener('click', e => { e.preventDefault(); scrollTo({ top: s.sec.offsetTop + s.sec.offsetHeight / 2 - innerHeight / 2, behavior: reduce ? 'auto' : 'smooth' }); });
    dots.append(a); return a;
  });

  // HUD + parallax + active planet. Geometry is measured once (and on resize), so a frame never touches layout.
  const hd = $('#hud-d'), hp = $('#hud-p');
  let mx = 0, my = 0, smx = 0, smy = 0, maxY = 1, lastHd = '', lastHp = '', lastBest = -2;
  addEventListener('pointermove', e => { mx = e.clientX / innerWidth * 2 - 1; my = e.clientY / innerHeight * 2 - 1; }, { passive: true });
  function measure() {
    maxY = Math.max(1, document.documentElement.scrollHeight - innerHeight);
    stops.forEach(s => { const r = s.sec.getBoundingClientRect(); s.mid = r.top + scrollY + r.height / 2; });
  }
  measure(); addEventListener('resize', measure); addEventListener('load', measure);
  if (window.ResizeObserver) new ResizeObserver(measure).observe(document.body);
  const sunEl = $('#sun'); let lastSo = -1;
  window.Tick.add((now, dt) => {
    const y = Tick.y, H = innerHeight;
    const so = Math.max(0, Math.min(1, 1.25 - y / (H * 0.55))); const sov = Math.round(so * 100) / 100;
    if (sov !== lastSo) { lastSo = sov; sunEl.style.opacity = sov; }
    const k = 1 - Math.exp(-dt * 6); smx += (mx - smx) * k; smy += (my - smy) * k;
    const prog = Math.max(0, Math.min(1, y / maxY));
    const dtxt = (prog * 4.37).toFixed(2) + ' ly'; if (dtxt !== lastHd) { hd.textContent = dtxt; lastHd = dtxt; }
    let best = -1, bd = 1e9, visited = 0;
    for (let i = 0; i < stops.length; i++) {
      const s = stops[i], c = s.mid - y - H / 2;
      if (!reduce && Math.abs(c) < H * 1.6) s.fl.style.transform = `translate3d(${(smx * -22 * s.depth * 6).toFixed(2)}px,${(-c * s.depth * 0.9 + smy * -14 * s.depth * 6).toFixed(2)}px,0)`;
      if (s.p && c < H * 0.25) visited++;
      if (s.p && Math.abs(c) < bd) { bd = Math.abs(c); best = i; }
    }
    const ptxt = Math.min(PN, visited) + ' / ' + PN; if (ptxt !== lastHp) { hp.textContent = ptxt; lastHp = ptxt; }
    if (best !== lastBest) { lastBest = best; dl.forEach((a, i) => a.classList.toggle('on', i === best)); }
  }, 10);
})();
