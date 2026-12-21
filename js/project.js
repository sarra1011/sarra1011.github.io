(function () {
  const app = document.getElementById('app');
  function h(tag, attrs, ...kids) {
    const e = document.createElement(tag);
    for (const k in (attrs || {})) { const v = attrs[k]; if (k === 'class') e.className = v; else e.setAttribute(k, v); }
    kids.flat().forEach(c => { if (c != null && c !== false) e.append(c.nodeType ? c : document.createTextNode(c)); });
    return e;
  }
  const slug = new URLSearchParams(location.search).get('p');
  const ALL = PROJECTS.concat((window.SIDE || []).filter(x => x.demo));
  const idx = ALL.findIndex(p => p.slug === slug);
  if (idx < 0) {
    app.append(h('div', { class: 'page' }, h('div', { class: 'kicker' }, 'Signal lost'), h('h1', { class: 'grad' }, 'No planet here.'),
      h('p', { class: 'lead' }, 'This coordinate is empty.'), h('div', { style: 'margin-top:30px' }, h('a', { class: 'btn', href: 'projects.html' }, 'Back to the star map'))));
    return;
  }
  const p = ALL[idx], GRP = p.side ? ALL.filter(x => x.side) : PROJECTS, gi = GRP.indexOf(p), prev = GRP[(gi + GRP.length - 1) % GRP.length], next = GRP[(gi + 1) % GRP.length];
  document.title = `${p.name} · Sarra Bahlous`;
  const st = p.status.match(/Complet|Publish/i) ? 'done' : p.status.match(/Concept/i) ? 'idea' : 'live';

  const slot = h('div', { class: 'pslot' });
  const buttons = h('div', { style: 'display:flex;gap:12px;flex-wrap:wrap;margin-top:34px' },
    h('a', { class: 'btn', href: '#lab', 'data-warp': '' }, 'Try it live ↓'),
    p.links.map(l => h('a', { class: 'btn ghost', href: l[1], target: '_blank', rel: 'noopener' }, l[0] + ' ↗')));
  buttons.querySelector('a').addEventListener('click', e => { e.preventDefault(); document.getElementById('lab').scrollIntoView({ behavior: 'smooth', block: 'start' }); });

  app.append(
    h('section', { class: 'phero' },
      h('div', null,
        h('div', { class: 'kicker rv in' }, `${p.side ? 'Side orbit' : 'Planet ' + String(p.n).padStart(2, '0')} · ${p.code}`),
        h('h1', { class: 'rv in grad', style: '--d:.15s' }, p.name),
        h('p', { class: 'tagline rv in', style: '--d:.3s' }, p.tagline),
        h('div', { class: 'meta rv in', style: '--d:.45s' }, h('span', { class: 'chip' }, p.kind), h('span', { class: 'chip' }, p.period)),
        buttons),
      slot),
    h('section', { class: 'sec' },
      h('div', { class: 'two' },
        h('div', { class: 'rv' }, h('h2', null, h('small', null, 'The mission'), 'What this is'),
          h('p', { class: 'lead', style: 'font-size:20px;color:#d3d9ff' }, p.summary),
          h('div', { class: 'chips', style: 'margin-top:24px' }, p.tech.map(t => h('span', { class: 'chip' }, t)))),
        h('div', { class: 'rv', style: '--d:.15s' }, h('h2', null, h('small', null, 'Telemetry'), 'By the numbers'),
          h('div', { class: 'stats', style: 'grid-template-columns:1fr' }, p.stats.map(s => h('div', { class: 'stat' }, h('b', null, s[0]), h('span', null, s[1]))))))),
    (p.did && p.did.length ? h('section', { class: 'sec' },
      h('h2', { class: 'rv' }, h('small', null, 'Flight log'), 'What I did'),
      h('ul', { class: 'list' }, p.did.map((d, i) => h('li', { class: 'rv', style: `--d:${i * .08}s` }, d)))) : null),
    (p.arch ? h('section', { class: 'sec', id: 'arch' },
      h('h2', { class: 'rv' }, h('small', null, 'Control room'), 'Under the hood'),
      h('p', { class: 'note rv' }, 'Follow the signal from the Jenkinsfile to the optimized build. Hover a station to see what it does.'),
      h('div', { class: 'rv', id: 'arch-flow' }),
      h('h3', { class: 'rv arch-h3' }, 'The crew around it'),
      h('div', { class: 'rv', id: 'arch-crew' })) : null),
    h('section', { class: 'sec', id: 'lab' },
      h('div', { class: 'lab rv' },
        h('div', { class: 'lab-h' }, 'Live demo · runs in your browser'),
        h('h3', null, p.demo.title),
        h('p', { class: 'note' }, p.demo.note),
        h('div', { id: 'demo' }))),
    h('section', { class: 'sec' },
      h('div', { class: 'pnav' },
        h('a', { class: 'btn ghost', href: `project.html?p=${prev.slug}` }, '← ' + prev.name),
        h('a', { class: 'btn', href: 'projects.html' }, 'Star map'),
        h('a', { class: 'btn ghost', href: `project.html?p=${next.slug}` }, next.name + ' →')))
  );

  if (window.Planets && Planets.ok) Planets.add(slot, p.look);
  observeReveal(app);
  requestAnimationFrame(() => Site.arrive(slot));

  // build the demo only once it scrolls into view (keeps the landing silky)
  const demoRoot = document.getElementById('demo');
  const io = new IntersectionObserver(es => {
    if (es[0].isIntersecting) {
      io.disconnect();
      try { Demos[p.slug](demoRoot); } catch (e) { console.error(e); demoRoot.textContent = 'This demo failed to start: ' + e.message; }
    }
  }, { rootMargin: '300px' });
  io.observe(demoRoot);
  if (p.arch && window.Demos && Demos.arch) {
    const ar = document.getElementById('arch');
    const io2 = new IntersectionObserver(es => {
      if (es[0].isIntersecting) {
        io2.disconnect();
        try { Demos.arch[p.arch](document.getElementById('arch-flow')); Demos.arch[p.arch + 'Crew'](document.getElementById('arch-crew')); } catch (e) { console.error(e); }
      }
    }, { rootMargin: '300px' });
    io2.observe(ar);
  }
})();
