(function () {
  const $ = s => document.querySelector(s);
  function h(tag, attrs, ...kids) {
    const e = document.createElement(tag);
    for (const k in (attrs || {})) { const v = attrs[k]; if (k === 'class') e.className = v; else e.setAttribute(k, v); }
    kids.flat().forEach(c => { if (c != null && c !== false) e.append(c.nodeType ? c : document.createTextNode(c)); });
    return e;
  }
  const groups = { All: () => true, Research: p => /Research|Capstone/i.test(p.kind), Internship: p => /Internship/i.test(p.kind), Personal: p => /Personal/i.test(p.kind) };
  const grid = $('#grid'), cards = [];
  PROJECTS.forEach((p, i) => {
    const slot = h('div', { class: 'cs rv', style: `--d:150px;--d:${p.look.ring ? 130 : 150}px;--rd:${i * 0.05}s` });
    const st = p.status.match(/Complet|Publish/i) ? 'done' : p.status.match(/Concept/i) ? 'idea' : 'live';
    const card = h('a', { class: 'card rv', href: `project.html?p=${p.slug}`, 'data-warp': '', style: `--d:${(i % 3) * 0.08}s` },
      slot,
      h('div', { class: 'kicker' }, `Planet ${String(p.n).padStart(2, '0')}`),
      h('h3', null, p.name), h('p', null, p.tagline),
      h('div', { class: 'chips', style: 'margin-top:16px' }, p.tech.slice(0, 3).map(t => h('span', { class: 'chip' }, t))));
    card.addEventListener('click', e => { e.preventDefault(); Site.warpTo(card.getAttribute('href'), slot); });
    grid.append(card); cards.push({ card, p, slot });
    if (window.Planets && Planets.ok) { const it = Planets.add(slot, p.look); card.addEventListener('pointerenter', () => it.hover = true); card.addEventListener('pointerleave', () => it.hover = false); }
  });
  const f = $('#filters');
  Object.keys(groups).forEach((g, i) => {
    const b = h('button', { class: 'chip' + (i ? '' : ' on') }, g);
    b.addEventListener('click', () => {
      f.querySelectorAll('button').forEach(x => x.classList.remove('on')); b.classList.add('on');
      cards.forEach(c => c.card.classList.toggle('hide', !groups[g](c.p)));
    });
    f.append(b);
  });
  const sg = $('#side-grid');
  (window.SIDE || []).forEach((p, i) => {
    const live = !!p.demo;
    const st = p.status.match(/Complet|Publish/i) ? 'done' : 'live';
    const inner = [
      h('div', { class: 'kicker' }, p.kind),
      h('h3', null, p.name), h('p', null, p.tagline),
      h('div', { class: 'chips', style: 'margin-top:14px' }, p.tech.slice(0, 3).map(t => h('span', { class: 'chip' }, t))),
      live ? h('span', { class: 'go' }, 'Open the demo →') : h('span', { class: 'go dimgo' }, 'On the workbench')
    ];
    const c = live ? h('a', { class: 'scard rv', href: `project.html?p=${p.slug}`, style: `--d:${i * 0.08}s` }, inner) : h('div', { class: 'scard rv', style: `--d:${i * 0.08}s` }, inner);
    sg.append(c);
  });
  observeReveal(grid); observeReveal($('#side'));
})();
