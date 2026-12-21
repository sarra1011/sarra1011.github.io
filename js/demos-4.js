/* Demos 4/4: Firmware CI/CD pipeline optimizer (synthetic pipeline, real technique) */
(function () {
  const G = typeof window !== 'undefined' ? window : globalThis;
  const D = G.Demos, U = D.ui, core = D.core, h = U.h;

  /* A made-up nightly firmware pipeline. d = relative weight (never shown as a time), c = cacheable, w = workspace path it writes. */
  const BASE = [
    { id: 'checkout', d: 4, deps: [] },
    { id: 'clone_tools', d: 6, deps: ['checkout'], c: 1 },
    { id: 'build_hal', d: 22, deps: ['checkout'], w: 'out/hal', c: 1 },
    { id: 'build_drivers', d: 18, deps: ['checkout'], w: 'out/drivers', c: 1 },
    { id: 'build_app', d: 26, deps: ['build_hal', 'build_drivers'], w: 'out/app', c: 1 },
    { id: 'static_analysis', d: 20, deps: ['checkout'], c: 1 },
    { id: 'compliance_check', d: 12, deps: ['static_analysis'] },
    { id: 'unit_tests', d: 14, deps: ['build_app', 'clone_tools'] },
    { id: 'package', d: 8, deps: ['unit_tests', 'compliance_check'] },
    { id: 'hw_smoke', d: 10, deps: ['package'] },
    { id: 'report', d: 3, deps: ['hw_smoke'] }
  ];
  const clone = a => a.map(s => Object.assign({}, s, { deps: s.deps.slice() }));
  core.pipeVariant = function (k) {
    const s = clone(BASE);
    if (k === 'shared') { s[2].w = 'out/'; s[3].w = 'out/'; }
    if (k === 'cycle') s[8].deps.push('report');
    return s;
  };

  core.pipeAnalyze = function (stages, o) {
    const n = stages.length, idx = {}; stages.forEach((s, i) => idx[s.id] = i);
    const deps = stages.map(s => s.deps.map(d => idx[d]));
    const res = { serial: stages.reduce((a, s) => a + s.d, 0), edges: deps.reduce((a, d) => a + d.length, 0), cycle: null, added: [], n };
    const children = stages.map(() => []); deps.forEach((ds, i) => ds.forEach(j => children[j].push(i)));
    const ind = deps.map(d => d.length), q = [], order = [];
    ind.forEach((v, i) => { if (!v) q.push(i); });
    while (q.length) { const u = q.shift(); order.push(u); children[u].forEach(v => { if (--ind[v] === 0) q.push(v); }); }
    if (order.length < n) {
      const rem = new Set(); ind.forEach((v, i) => { if (v > 0) rem.add(i); });
      let cur = [...rem][0]; const seen = [];
      while (!seen.includes(cur)) { seen.push(cur); cur = deps[cur].find(j => rem.has(j)); }
      res.cycle = seen.slice(seen.indexOf(cur)).reverse().map(i => stages[i].id);
      return res;
    }
    const W = o.par ? o.workers : 1; res.W = W;
    // validator: two stages that could run side by side must not write the same path
    const anc = stages.map(() => new Set());
    order.forEach(u => deps[u].forEach(j => { anc[u].add(j); anc[j].forEach(x => anc[u].add(x)); }));
    if (o.par) for (let i = 0; i < n; i++) for (let j = i + 1; j < n; j++) {
      if (stages[i].w && stages[i].w === stages[j].w && !anc[j].has(i) && !anc[i].has(j)) {
        deps[j].push(i); res.added.push([stages[i].id, stages[j].id, stages[i].w]);
      }
    }
    const dur = stages.map(s => s.d * (1 - (s.c ? o.hit / 100 : 0))); res.dur = dur;
    // recompute order after added edges
    const ch2 = stages.map(() => []); deps.forEach((ds, i) => ds.forEach(j => ch2[j].push(i)));
    const in2 = deps.map(d => d.length), q2 = [], ord2 = []; in2.forEach((v, i) => { if (!v) q2.push(i); });
    while (q2.length) { const u = q2.shift(); ord2.push(u); ch2[u].forEach(v => { if (--in2[v] === 0) q2.push(v); }); }
    const tail = Array(n).fill(0);
    for (let k = n - 1; k >= 0; k--) { const u = ord2[k]; tail[u] = dur[u] + Math.max(0, ...ch2[u].map(v => tail[v])); }
    const est = Array(n).fill(0), prev = Array(n).fill(-1);
    ord2.forEach(u => { deps[u].forEach(j => { if (est[j] + dur[j] > est[u]) { est[u] = est[j] + dur[j]; prev[u] = j; } }); });
    let end = 0; for (let i = 0; i < n; i++) if (est[i] + dur[i] > est[end] + dur[end]) end = i;
    res.cp = est[end] + dur[end]; res.cpNodes = []; for (let u = end; u >= 0; u = prev[u]) res.cpNodes.unshift(u);
    const fin = Array(n).fill(0), free = Array(W).fill(0), done = Array(n).fill(false), sched = []; let left = n;
    while (left) {
      let best = -1;
      for (let i = 0; i < n; i++) if (!done[i] && deps[i].every(j => done[j]) && (best < 0 || tail[i] > tail[best])) best = i;
      const ready = Math.max(0, ...deps[best].map(j => fin[j]));
      let w = 0; for (let k = 1; k < W; k++) if (free[k] < free[w]) w = k;
      const s = Math.max(free[w], ready); fin[best] = s + dur[best]; free[w] = fin[best];
      sched.push({ i: best, w, s, e: fin[best] }); done[best] = true; left--;
    }
    res.sched = sched; res.after = Math.max(...fin);
    return res;
  };

  const fmt = m => { m = Math.round(m); return m >= 60 ? Math.floor(m / 60) + ' h ' + String(m % 60).padStart(2, '0') + ' min' : m + ' min'; };
  const COL = ['#6ee7ff', '#9b7bff', '#ffc46b', '#ff7bd5', '#6cf0b0', '#8fb4ff'];

  D.firmware = function (root) {
    const { inp, out } = U.shell(root, 'The pipeline and your knobs', 'Before and after');
    const st = { v: 'clean', workers: 3, par: true, hit: 60 }; let stages = core.pipeVariant(st.v), res;
    inp.append(h('div', { class: 'io-h' }, 'PICK A PIPELINE'));
    U.chips(inp, [{ l: 'Clean nightly', v: 'clean' }, { l: 'Shared workspace', v: 'shared' }, { l: 'Broken (cycle)', v: 'cycle' }], st.v, v => { st.v = v; stages = core.pipeVariant(v); table(); run(); });
    const tbl = h('div', { class: 'logbox', style: 'height:auto;max-height:230px;justify-content:flex-start;margin-bottom:16px' }); inp.append(tbl);
    function table() {
      tbl.innerHTML = '';
      stages.forEach(s => tbl.append(h('div', null, s.id.padEnd(17, ' ').replace(/ /g, '\u00a0') + (s.d <= 6 ? 'light ' : s.d <= 14 ? 'medium' : 'heavy ').replace(/ /g, '\u00a0') + '  ← ' + (s.deps.join(', ') || 'start'))));
    }
    U.toggle(inp, 'Run independent stages in parallel', true, v => { st.par = v; run(); });
    U.slider(inp, { label: 'Build agents', min: 1, max: 6, value: st.workers, fmt: v => v + (v === 1 ? ' agent' : ' agents'), onInput: v => { st.workers = v; run(); } });
    U.slider(inp, { label: 'Cache reuse (cacheable stages)', min: 0, max: 90, step: 5, value: st.hit, fmt: v => v === 0 ? 'none' : v < 35 ? 'low' : v < 70 ? 'medium' : 'high', onInput: v => { st.hit = v; run(); } });
    inp.append(h('p', { class: 'note', style: 'margin:6px 0 0' }, 'This is an illustrative pipeline, not company data, and the stage weights are only relative. It shows the technique: turn the pipeline into a dependency graph, check that every proposed change is safe, then re-schedule.'));

    res = core.pipeAnalyze(stages, st);
    const cv = U.canvas(out, 0.64, (c, w, hh) => {
      if (res.cycle) { U.text(c, 'No schedule: the graph contains a cycle.', 8, 24, '#ff6b81', 12); U.text(c, res.cycle.concat(res.cycle[0]).join(' → '), 8, 48, '#ffc46b', 11); return; }
      const L = 44, T = 20, Rr = 10, Wd = w - L - Rr, lanes = 1 + res.W, tmax = res.serial;
      const rowH = (hh - T - 24) / (lanes + 0.5), X = t => L + t / tmax * Wd;
      U.text(c, 'TIME →', 4, 11, '#6ee7ff', 9);
      c.strokeStyle = 'rgba(150,170,255,.10)'; c.lineWidth = 1; c.beginPath();
      for (let t = 0; t <= tmax; t += 30) { c.moveTo(X(t), T); c.lineTo(X(t), hh - 18); }
      c.stroke();
            const block = (lane, s, e, i, crit) => {
        const y = T + (lane === 0 ? 0 : lane + 0.5) * rowH + 2, bw = Math.max(1, X(e) - X(s) - 1), bh = rowH - 5;
        c.fillStyle = COL[i % COL.length] + (crit === false ? '66' : 'cc'); c.fillRect(X(s), y, bw, bh);
        if (crit) { c.strokeStyle = '#ffc46b'; c.lineWidth = 1.6; c.strokeRect(X(s) + .8, y + .8, bw - 1.6, bh - 1.6); }
        const chars = Math.floor((bw - 4) / 5.6);
        if (chars >= 4) U.text(c, stages[i].id.slice(0, chars), X(s) + 3, y + bh / 2 + 3, '#04050d', 9);
      };
      U.text(c, 'before', 2, T + rowH / 2 + 3, '#98a1d1', 9);
      let t0 = 0; stages.forEach((s, i) => { block(0, t0, t0 + s.d, i, false); t0 += s.d; });
      for (let k = 0; k < res.W; k++) U.text(c, 'ag.' + (k + 1), 2, T + (k + 1.5) * rowH + rowH / 2 + 3, '#98a1d1', 9);
      res.sched.forEach(b => block(b.w + 1, b.s, b.e, b.i, res.cpNodes.includes(b.i)));
      c.strokeStyle = '#6cf0b0'; c.setLineDash([4, 4]); c.beginPath(); c.moveTo(X(res.after), T); c.lineTo(X(res.after), hh - 18); c.stroke(); c.setLineDash([]);
    });
    const box = h('div'); out.append(box);
    function run() {
      res = core.pipeAnalyze(stages, st); cv.redraw(); box.innerHTML = '';
      const log = h('div', { class: 'logbox', style: 'margin-top:12px;height:auto;justify-content:flex-start' });
      const line = (t, cls) => log.append(h('div', { class: cls || '' }, t));
      if (res.cycle) {
        line(`✗ Cycle found: ${res.cycle.concat(res.cycle[0]).join(' → ')}`, 'bad');
        line('✗ No valid order exists, so no change is accepted.', 'bad');
        box.append(U.verdict('bad', 'Optimization rejected', 'A stage cannot wait for itself. The validator stops here instead of guessing.'), log);
        return;
      }
      line(`✓ Dependency graph built: ${res.n} stages, ${res.edges} edges`);
      line('✓ Topological order exists, no cycle');
      if (res.added.length) res.added.forEach(a => line(`⚠ ${a[0]} and ${a[1]} both write ${a[2]}: kept sequential`, 'warn'));
      else if (st.par) line('✓ No two parallel stages write the same path');
      line('◆ Critical path: ' + res.cpNodes.map(i => stages[i].id).join(' → '));
      const saved = res.serial - res.after;
      box.append(
        U.verdict(saved > 0 ? 'good' : 'mid', saved > 0 ? 'Shorter end-to-end run' : 'No gain with these settings', st.par ? 'Same stages, same order of dependencies, just not waiting in a single line.' : 'Parallelism is off: stages still run one after another.'),
        U.kv([['as written', 'one long line'], ['optimized', st.par ? 'stages overlap' : 'still one line'], ['longest chain', 'sets the floor']]), log);
    }
    table(); run();
  };

  /* ============================================ ARCHITECTURE ("Under the hood") */
  const A = D.arch = D.arch || {};
  const NS = 'http://www.w3.org/2000/svg';
  const sv = (tag, attrs, parent) => { const e = document.createElementNS(NS, tag); for (const k in attrs) e.setAttribute(k, attrs[k]); if (parent) parent.append(e); return e; };
  const STATIONS = [
    { n: 'Jenkinsfile', g: '{ }', t: 'The pipeline as written: Groovy code that says what runs and in what order.' },
    { n: 'Parser', g: 'AST', t: 'Reads the Groovy syntax tree and pulls out stages, steps, parallel blocks, agents, environment variables and artifacts.' },
    { n: 'Pipeline graph', g: 'DAG', t: 'Every stage becomes a node, every dependency an edge. Now the pipeline is something you can reason about.' },
    { n: 'LLM advisor', g: 'LLM', t: 'Reads the graph, not the raw file, and answers in structured JSON: parallelize these stages, reuse that artifact.' },
    { n: 'Validator', g: '✓', t: 'Checks every suggestion on the graph: topological order, cycles, race and workspace conflicts. Unsafe ideas are rejected.' },
    { n: 'Code generator', g: '</>', t: 'Writes the optimized Jenkinsfile with parallel stages, caching and artifact reuse, keeping the original behaviour.' },
    { n: 'Estimator', g: 'Δt', t: 'Computes the time saved and the new critical path from the graph and past runs. A calculation, never an LLM guess.' }
  ];
  const REJECT = 'A suggestion fails validation, for example two stages that would write the same folder in parallel. It goes back to the advisor.';
  // timeline of the signal: each leg travels, then dwells on its destination
  const LEGS = [[0, 1], [1, 2], [2, 3], [3, 4], [4, 3, 'bad'], [3, 4], [4, 5], [5, 6]];

  A.firmware = function (root) {
    const wrap = h('div', { class: 'arch' }); root.append(wrap);
    const cap = h('div', { class: 'arch-cap' }); 
    let vertical = null, svg, nodes = [], packet, rej, pinned = -1, tl = 0, legI = 0, tLeg = 0;
    function pos(i) { return vertical ? [170, 56 + i * 96] : [75 + i * 141, 108]; }

    function build() {
      wrap.innerHTML = ''; nodes = [];
      svg = sv('svg', { viewBox: vertical ? '0 0 420 700' : '0 -14 1000 206', class: 'arch-svg', role: 'img', 'aria-label': 'Architecture of the pipeline optimizer' });
      const defs = sv('defs', {}, svg);
      const gl = sv('filter', { id: 'agl', x: '-60%', y: '-60%', width: '220%', height: '220%' }, defs); sv('feGaussianBlur', { stdDeviation: '5' }, gl);
      // rails
      for (let i = 0; i < 6; i++) { const [x1, y1] = pos(i), [x2, y2] = pos(i + 1); sv('line', { x1, y1, x2, y2, class: 'arch-rail' }, svg); }
      // rejection loop (curve above or beside the validator -> advisor)
      const [ax, ay] = pos(3), [bx, by] = pos(4);
      rej = sv('path', { d: vertical ? `M ${bx} ${by} C ${bx - 120} ${by - 10}, ${ax - 120} ${ay + 10}, ${ax} ${ay}` : `M ${bx} ${by} C ${bx - 30} ${by - 150}, ${ax + 30} ${ay - 150}, ${ax} ${ay}`, class: 'arch-rej' }, svg);
      sv('text', vertical ? { x: ax - 100, y: (ay + by) / 2 + 4, class: 'arch-lbl bad', 'text-anchor': 'end' } : { x: (ax + bx) / 2, y: ay - 98, class: 'arch-lbl bad', 'text-anchor': 'middle' }, svg).textContent = vertical ? 'retry' : 'unsafe? ask again';
      sv('circle', { r: 14, class: 'arch-packet-glow', filter: 'url(#agl)' }, svg); packet = sv('circle', { r: 7, class: 'arch-packet' }, svg);
      STATIONS.forEach((st, i) => {
        const [x, y] = pos(i), g = sv('g', { class: 'arch-node', tabindex: '0', transform: `translate(${x} ${y})` }, svg);
        sv('circle', { r: 34, class: 'arch-halo', filter: 'url(#agl)' }, g);
        sv('circle', { r: 30, class: 'arch-orb' }, g);
        sv('text', { class: 'arch-glyph', 'text-anchor': 'middle', y: 5 }, g).textContent = st.g;
        sv('text', { class: 'arch-no', 'text-anchor': 'middle', y: -42 }, g).textContent = String(i + 1).padStart(2, '0');
        sv('text', vertical ? { class: 'arch-lbl', x: 46, y: 5 } : { class: 'arch-lbl', 'text-anchor': 'middle', y: 58 }, g).textContent = st.n;
        g.addEventListener('pointerenter', () => { pinned = i; show(i); });
        g.addEventListener('pointerleave', () => { pinned = -1; });
        g.addEventListener('focus', () => { pinned = i; show(i); }); g.addEventListener('blur', () => { pinned = -1; });
        nodes.push(g);
      });
      wrap.append(svg, cap);
      show(0);
    }
    function show(i, bad) {
      nodes.forEach((n, k) => n.classList.toggle('on', k === i));
      cap.className = 'arch-cap' + (bad ? ' bad' : '');
      cap.innerHTML = ''; cap.append(h('b', null, bad ? 'Rejected' : STATIONS[i].n), h('span', null, bad ? REJECT : STATIONS[i].t));
    }
    function pt(i) { return pos(i); }
    const mode = () => root.clientWidth < 640;
    function ensure() { const v = mode(); if (v !== vertical) { vertical = v; build(); } }
    ensure(); new ResizeObserver(ensure).observe(root);

    const TRAVEL = 0.85, DWELL = 1.55; let shown = false;
    U.loop(root, dt => {
      tLeg += dt; const leg = LEGS[legI], bad = leg[2] === 'bad';
      const [x1, y1] = pt(leg[0]), [x2, y2] = pt(leg[1]); let x = x2, y = y2;
      if (tLeg < TRAVEL) {
        const k = tLeg / TRAVEL, e = k * k * (3 - 2 * k);
        if (bad) { const p = rej.getPointAtLength(e * rej.getTotalLength()); x = p.x; y = p.y; } else { x = x1 + (x2 - x1) * e; y = y1 + (y2 - y1) * e; }
      } else if (!shown) { shown = true; if (pinned < 0) show(leg[1], bad); }
      const cls = bad ? ' bad' : '';
      packet.setAttribute('cx', x); packet.setAttribute('cy', y); packet.setAttribute('class', 'arch-packet' + cls);
      const glow = svg.querySelector('.arch-packet-glow'); glow.setAttribute('cx', x); glow.setAttribute('cy', y); glow.setAttribute('class', 'arch-packet-glow' + cls);
      if (tLeg > TRAVEL + DWELL) { tLeg = 0; shown = false; legI = (legI + 1) % LEGS.length; }
    });
  };

  /* the crew: agents orbiting an orchestrator */
  const CREW = [
    { n: 'Optimizer', t: 'Turns the pipeline graph into safe speed-ups: parallel stages, artifact reuse, caching.' },
    { n: 'Quality', t: 'Quality checks on the firmware pipeline before a build moves on.' },
    { n: 'Validation', t: 'Confirms every proposed change against the dependency graph.' },
    { n: 'Monitoring', t: 'Watches jobs and runs, and flags what looks wrong.' },
    { n: 'Migration QA', t: 'Quality assurance for the move from Jenkins to GitHub Actions.' }
  ];
  A.firmwareCrew = function (root) {
    const wrap = h('div', { class: 'arch crew' }); root.append(wrap);
    const svg = sv('svg', { viewBox: '0 -10 560 450', class: 'arch-svg', role: 'img', 'aria-label': 'The agent crew around the orchestrator' }); wrap.append(svg);
    const cap = h('div', { class: 'arch-cap' }); wrap.append(cap);
    const defs = sv('defs', {}, svg), gl = sv('filter', { id: 'cgl', x: '-60%', y: '-60%', width: '220%', height: '220%' }, defs); sv('feGaussianBlur', { stdDeviation: '6' }, gl);
    const cx = 280, cy = 215, R = 150;
    sv('ellipse', { cx, cy, rx: R, ry: R * 0.78, class: 'arch-ring' }, svg);
    sv('ellipse', { cx, cy, rx: R * 1.45, ry: R * 1.12, class: 'arch-ring faint' }, svg);
    const hub = sv('g', { transform: `translate(${cx} ${cy})`, class: 'arch-node hub', tabindex: '0' }, svg);
    sv('circle', { r: 66, class: 'arch-halo', filter: 'url(#cgl)' }, hub); sv('circle', { r: 60, class: 'arch-orb' }, hub);
    sv('text', { class: 'arch-glyph small', 'text-anchor': 'middle', y: -2 }, hub).textContent = 'Orchestrator';
    sv('text', { class: 'arch-no', 'text-anchor': 'middle', y: 16 }, hub).textContent = 'LangGraph';
    sv('text', { class: 'arch-no', 'text-anchor': 'middle', y: 30 }, hub).textContent = 'CrewAI';
    const ag = CREW.map((c, i) => {
      const g = sv('g', { class: 'arch-node', tabindex: '0' }, svg);
      sv('circle', { r: 26, class: 'arch-halo', filter: 'url(#cgl)' }, g); sv('circle', { r: 22, class: 'arch-orb' }, g);
      sv('text', { class: 'arch-glyph', 'text-anchor': 'middle', y: 4 }, g).textContent = String(i + 1);
      sv('text', { class: 'arch-lbl', 'text-anchor': 'middle', y: 42 }, g).textContent = c.n;
      g.addEventListener('pointerenter', () => { hold = i; show(i); }); g.addEventListener('pointerleave', () => { hold = -1; });
      g.addEventListener('focus', () => { hold = i; show(i); }); g.addEventListener('blur', () => { hold = -1; });
      return g;
    });
    const moon = sv('g', { class: 'arch-node', tabindex: '0' }, svg);
    sv('circle', { r: 20, class: 'arch-halo', filter: 'url(#cgl)' }, moon); sv('circle', { r: 17, class: 'arch-orb rag' }, moon);
    sv('text', { class: 'arch-glyph', 'text-anchor': 'middle', y: 4 }, moon).textContent = 'RAG';
    sv('text', { class: 'arch-lbl', 'text-anchor': 'middle', y: -28 }, moon).textContent = 'Knowledge';
    let hold = -1, cur = 0, a = 0, last = 0;
    function show(i) {
      ag.forEach((g, k) => g.classList.toggle('on', k === i)); moon.classList.toggle('on', i === 99); hub.classList.toggle('on', i === 100);
      cap.innerHTML = '';
      if (i === 99) cap.append(h('b', null, 'Knowledge'), h('span', null, 'Retrieval over pipeline and firmware knowledge, so the agents look things up instead of guessing.'));
      else if (i === 100) cap.append(h('b', null, 'Orchestrator'), h('span', null, 'Routes each task to the right agent and collects the answers, built with LangGraph and CrewAI.'));
      else cap.append(h('b', null, CREW[i].n + ' agent'), h('span', null, CREW[i].t));
    }
    moon.addEventListener('pointerenter', () => { hold = 99; show(99); }); moon.addEventListener('pointerleave', () => { hold = -1; });
    hub.addEventListener('pointerenter', () => { hold = 100; show(100); }); hub.addEventListener('pointerleave', () => { hold = -1; });
    let acc = 0; show(0);
    U.loop(root, dt => {
      a += dt * 0.16; acc += dt;
      ag.forEach((g, i) => { const th = a + i * Math.PI * 2 / CREW.length; g.setAttribute('transform', `translate(${cx + Math.cos(th) * R} ${cy + Math.sin(th) * R * 0.78})`); });
      const tm = -a * 0.7 + 1; moon.setAttribute('transform', `translate(${cx + Math.cos(tm) * R * 1.45} ${cy + Math.sin(tm) * R * 1.12})`);
      if (hold < 0 && acc > 3.2) { acc = 0; cur = (cur + 1) % (CREW.length + 1); show(cur === CREW.length ? 99 : cur); }
    });
  };
})();
