/* Demos 2/3: Digital twin (federated learning), Wildfire, SOC, LoRaWAN */
(function () {
  const G = typeof window !== 'undefined' ? window : globalThis;
  const D = G.Demos, U = D.ui, core = D.core, h = U.h;
  const COL = ['#6ee7ff', '#ff7bd5', '#ffc46b'];

  /* ============================================================ FEDERATED LEARNING */
  core.fedData = function (skew, seed) {
    const R = U.mulberry(seed), C = [[-1.45, -0.8], [1.45, -0.8], [0, 1.55]], K = 5, n = 90, clients = [];
    for (let k = 0; k < K; k++) {
      const pr = [1 / 3, 1 / 3, 1 / 3].map(x => (1 - skew) * x); pr[k % 3] += skew * 0.55; pr[(k + 1) % 3] += skew * 0.45;
      const sh = [(R() * 2 - 1) * 0.9 * skew, (R() * 2 - 1) * 0.9 * skew], X = [], Y = [];
      for (let i = 0; i < n; i++) { const r = R(), c = r < pr[0] ? 0 : r < pr[0] + pr[1] ? 1 : 2; X.push([C[c][0] + sh[0] + 1.15 * U.gauss(R), C[c][1] + sh[1] + 1.15 * U.gauss(R)]); Y.push(c); }
      clients.push({ X, Y });
    }
    const tX = [], tY = []; for (let c = 0; c < 3; c++) for (let i = 0; i < 90; i++) { tX.push([C[c][0] + 1.15 * U.gauss(R), C[c][1] + 1.15 * U.gauss(R)]); tY.push(c); }
    return { clients, test: { X: tX, Y: tY } };
  };
  core.predict = function (W, x) { let b = -1e9, bi = 0; for (let c = 0; c < 3; c++) { const z = W[c * 3] * x[0] + W[c * 3 + 1] * x[1] + W[c * 3 + 2]; if (z > b) { b = z; bi = c; } } return bi; };
  core.acc = function (W, d) { let ok = 0; for (let i = 0; i < d.X.length; i++) if (core.predict(W, d.X[i]) === d.Y[i]) ok++; return ok / d.X.length; };
  core.sgdStep = function (W, d, lr) {
    const g = new Float64Array(9), n = d.X.length;
    for (let i = 0; i < n; i++) {
      const x = d.X[i], z = [0, 0, 0]; let m = -1e9;
      for (let c = 0; c < 3; c++) { z[c] = W[c * 3] * x[0] + W[c * 3 + 1] * x[1] + W[c * 3 + 2]; m = Math.max(m, z[c]); }
      let s = 0; for (let c = 0; c < 3; c++) { z[c] = Math.exp(z[c] - m); s += z[c]; }
      for (let c = 0; c < 3; c++) { const e = z[c] / s - (d.Y[i] === c ? 1 : 0); g[c * 3] += e * x[0]; g[c * 3 + 1] += e * x[1]; g[c * 3 + 2] += e; }
    }
    for (let j = 0; j < 9; j++) W[j] -= lr * g[j] / n;
  };
  core.fedRun = function (data, rounds, E, lr) {
    const cl = data.clients, K = cl.length, R0 = U.mulberry(99), W0 = Float64Array.from({ length: 9 }, () => U.gauss(R0) * 1.6);
    let Gm = Float64Array.from(W0), Cn = Float64Array.from(W0);
    const Loc = cl.map(() => Float64Array.from(W0)), pool = { X: [], Y: [] };
    cl.forEach(c => { pool.X.push(...c.X); pool.Y.push(...c.Y); });
    const hist = [], snaps = [];
    for (let r = 0; r < rounds; r++) {
      const locals = cl.map(c => { const W = Float64Array.from(Gm); for (let e = 0; e < E; e++) core.sgdStep(W, c, lr); return W; });
      Gm = new Float64Array(9); locals.forEach(W => { for (let j = 0; j < 9; j++) Gm[j] += W[j] / K; });
      for (let e = 0; e < E; e++) core.sgdStep(Cn, pool, lr);
      let la = 0; Loc.forEach((W, k) => { for (let e = 0; e < E; e++) core.sgdStep(W, cl[k], lr); la += core.acc(W, data.test) / K; });
      hist.push({ fed: core.acc(Gm, data.test), cen: core.acc(Cn, data.test), loc: la }); snaps.push(Float64Array.from(Gm));
    }
    return { hist, snaps };
  };

  D.twin = function (root) {
    const { inp, out } = U.shell(root, 'Configure the farms', 'What the global model learns');
    const st = { skew: 0.8, E: 4, rounds: 30, seed: 4 }; let run = null, shown = 0, playing = false, acc = 0;
    U.slider(inp, { label: 'How different are the farms (non-IID)', min: 0, max: 1, step: 0.05, value: st.skew, fmt: v => v === 0 ? 'identical' : Math.round(v * 100) + '%', onInput: v => { st.skew = v; compute(); } });
    U.slider(inp, { label: 'Local steps per round', min: 1, max: 10, step: 1, value: st.E, onInput: v => { st.E = v; compute(); } });
    U.slider(inp, { label: 'Communication rounds', min: 5, max: 60, step: 1, value: st.rounds, onInput: v => { st.rounds = v; compute(); } });
    const bt = h('div', { class: 'btns' }); inp.append(bt);
    U.button(bt, '▶ Train', () => { shown = 0; playing = true; });
    U.button(bt, '↻ New farms', () => { st.seed++; compute(); }, 'ghost');
    inp.append(h('div', { class: 'io-h', style: 'margin-top:24px' }, 'MY RESULTS ON THE REAL PIPELINE'));
    [['Centralised', 78.3], ['FedAvg · 5 clients', 75.1], ['Local models only', 66.8]].forEach((r, i) => inp.append(h('div', { style: 'margin-bottom:4px' }, h('div', { class: 'row', style: 'margin:0' }, h('label', { style: 'margin:0 0 4px' }, h('span', null, r[0]), h('b', null, r[1] + '%'))), h('div', { class: 'bar' + (i === 2 ? ' red' : ''), style: 'margin:0 0 10px' }, h('i', { style: 'width:' + r[1] + '%' })))));
    inp.append(h('p', { class: 'note', style: 'font-size:12px;margin:0' }, 'Eight criticality classes, five simulated farms, 6,000 rows. Federation costs 3.2 points against centralised and gains 8.3 over training alone.'));

    const grid = h('div', { class: 'grid2' }); out.append(grid);
    const map = U.canvas(grid, 0.85, (c, w, hh) => {
      if (!run) return; const W = run.snaps[Math.max(0, Math.min(shown, run.snaps.length) - 1)] || new Float64Array(9), x0 = -4.2, x1 = 4.2, y0 = -3.6, y1 = 4.2;
      const gx = 52, gy = Math.round(gx * hh / w), cw = w / gx, ch = (hh - 14) / gy, cols = ['#12404c', '#4a2048', '#4d3b1b'];
      for (let i = 0; i < gx; i++) for (let j = 0; j < gy; j++) { const X = x0 + (i + .5) / gx * (x1 - x0), Y = y1 - (j + .5) / gy * (y1 - y0); c.fillStyle = shown ? cols[core.predict(W, [X, Y])] : '#0d1130'; c.fillRect(Math.floor(i * cw), Math.floor(14 + j * ch), Math.ceil(cw) + 1, Math.ceil(ch) + 1); }
      run.data.test.X.forEach((p, i) => { if (i % 2) return; c.fillStyle = COL[run.data.test.Y[i]]; c.beginPath(); c.arc((p[0] - x0) / (x1 - x0) * w, 14 + (y1 - p[1]) / (y1 - y0) * (hh - 14), 2.2, 0, 7); c.fill(); });
      U.text(c, 'GLOBAL MODEL · decision regions', 4, 10, '#6ee7ff', 9);
    });
    const curve = U.canvas(grid, 0.85, (c, w, hh) => {
      if (!run) return; const L = 30, T = 24, Wd = w - L - 8, H = hh - T - 22, n = run.hist.length;
      U.text(c, 'TEST ACCURACY PER ROUND', 4, 10, '#6ee7ff', 9); U.grid(c, L, T, Wd, H, 4, 4);
      const X = i => L + i / Math.max(1, n - 1) * Wd, Y = v => T + (1 - (v - 0.4) / 0.55) * H;
      [['cen', '#6ee7ff', 'central'], ['loc', '#ffc46b', 'local'], ['fed', '#ff7bd5', 'FedAvg']].forEach(([k, col, nm], q) => {
        c.strokeStyle = col; c.lineWidth = k === 'fed' ? 2.2 : 3.2; c.setLineDash(k === 'fed' ? [7, 5] : []); c.beginPath();
        for (let i = 0; i < Math.min(shown, n); i++) { const x = X(i), y = Y(run.hist[i][k]); i ? c.lineTo(x, y) : c.moveTo(x, y); } c.stroke(); c.setLineDash([]);
        c.fillStyle = col; c.fillRect(L + q * 62, hh - 12, 8, 3); U.text(c, nm, L + q * 62 + 12, hh - 6, col, 9);
      });
      U.text(c, '40%', L - 4, Y(.4) + 3, null, 9, 'right'); U.text(c, '95%', L - 4, Y(.95) + 3, null, 9, 'right');
    });
    const box = h('div'); out.append(box);

    function compute() { const data = core.fedData(st.skew, st.seed); run = Object.assign(core.fedRun(data, st.rounds, st.E, 0.06), { data }); shown = st.rounds; playing = false; refresh(); }
    function refresh() {
      map.redraw(); curve.redraw(); const r = run.hist[Math.min(shown, run.hist.length) - 1]; box.innerHTML = '';
      if (!r) { box.append(U.verdict('mid', 'Press Train to watch the rounds')); return; }
      box.append(U.kv([['round', shown + ' / ' + st.rounds], ['FedAvg', (r.fed * 100).toFixed(0) + '%'], ['central', (r.cen * 100).toFixed(0) + '%'], ['local only', (r.loc * 100).toFixed(0) + '%']]),
        U.verdict(r.fed - r.loc > 0.03 ? 'good' : 'mid', 'Sharing models beats training alone by ' + ((r.fed - r.loc) * 100).toFixed(0) + ' points', 'No farm ever sent its raw data, only model weights.'));
    }
    U.loop(root, (dt) => { if (playing) { acc += dt; if (acc > 0.11) { acc = 0; shown++; if (shown >= st.rounds) { shown = st.rounds; playing = false; } refresh(); } } });
    compute();
  };

  /* =================================================================== WILDFIRE */
  core.fireInit = function (cols, rows, density, seed) {
    const R = U.mulberry(seed), cells = new Uint8Array(cols * rows), timer = new Uint8Array(cols * rows);
    for (let y = 0; y < rows; y++) for (let x = 0; x < cols; x++) {
      const lake = Math.hypot((x - cols * 0.7) / 4.5, (y - rows * 0.35) / 3) < 1;
      cells[y * cols + x] = !lake && R() < density ? 1 : 0;
    }
    return { cols, rows, cells, timer, R, t: 0, burnt: 0, trees: cells.reduce((a, v) => a + (v === 1 ? 1 : 0), 0) };
  };
  core.fireStep = function (F, wd, ws) {
    const { cols, rows, cells, timer, R } = F, wx = Math.cos(wd), wy = Math.sin(wd), nxt = [];
    for (let y = 0; y < rows; y++) for (let x = 0; x < cols; x++) {
      const i = y * cols + x; if (cells[i] !== 2) continue;
      for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
        if (!dx && !dy) continue; const X = x + dx, Y = y + dy; if (X < 0 || Y < 0 || X >= cols || Y >= rows) continue;
        const j = Y * cols + X; if (cells[j] !== 1) continue;
        const cos = (dx * wx + dy * wy) / Math.hypot(dx, dy), p = U.clamp(0.2 * (1 + 2 * ws * cos), 0.02, 0.9) * (dx && dy ? 0.72 : 1);
        if (R() < p) nxt.push(j);
      }
      if (--timer[i] <= 0) { cells[i] = 3; }
    }
    nxt.forEach(j => { if (cells[j] === 1) { cells[j] = 2; timer[j] = 3; F.burnt++; } });
    F.t++;
  };

  D.wildfire = function (root) {
    const { inp, out } = U.shell(root, 'Set up the forest', 'What the network sees');
    const COLS = 46, ROWS = 26; const st = { sensors: 12, ws: 0.5, wd: 40, density: 0.8, seed: 9 };
    let F, sensors = [], alert = null, waves = [], acc = 0, ignited = false;
    U.slider(inp, { label: 'Sensor nodes', min: 0, max: 40, step: 1, value: st.sensors, onInput: v => { st.sensors = v; reset(true); } });
    U.slider(inp, { label: 'Wind strength', min: 0, max: 1, step: 0.05, value: st.ws, fmt: v => Math.round(v * 100) + '%', onInput: v => { st.ws = v; } });
    U.slider(inp, { label: 'Wind direction', min: 0, max: 359, step: 1, value: st.wd, fmt: v => v + '°', onInput: v => { st.wd = v; } });
    U.slider(inp, { label: 'Tree density', min: 0.5, max: 0.95, step: 0.01, value: st.density, fmt: v => Math.round(v * 100) + '%', onInput: v => { st.density = v; reset(true); } });
    const bt = h('div', { class: 'btns' }); inp.append(bt);
    U.button(bt, '🔥 Light a fire', () => { if (!ignited) ignite(null); });
    U.button(bt, '↻ Reset', () => reset(true), 'ghost');
    inp.append(h('p', { class: 'note', style: 'margin:6px 0 0' }, 'You can also click anywhere in the forest to start the fire there. A node raises the alarm when flames come within 3 cells.'));

    const cv = U.canvas(out, ROWS / COLS, (c, w, hh) => {
      if (!F) return; const cw = w / COLS, ch = hh / ROWS, t = performance.now() / 1000;
      c.fillStyle = '#071018'; c.fillRect(0, 0, w, hh);
      for (let y = 0; y < ROWS; y++) for (let x = 0; x < COLS; x++) {
        const v = F.cells[y * COLS + x], px = x * cw, py = y * ch;
        if (v === 1) { c.fillStyle = `hsl(${128 + ((x * 7 + y * 13) % 24)},42%,${17 + ((x * 3 + y * 5) % 8)}%)`; c.fillRect(px, py, cw + .5, ch + .5); }
        else if (v === 2) { const f = .5 + .5 * Math.sin(t * 12 + x * 1.7 + y); c.fillStyle = `hsl(${14 + f * 28},100%,${50 + f * 14}%)`; c.fillRect(px, py, cw + .5, ch + .5); c.fillStyle = 'rgba(255,200,120,.12)'; c.beginPath(); c.arc(px + cw / 2, py + ch / 2, cw * 2.4, 0, 7); c.fill(); }
        else if (v === 3) { c.fillStyle = '#23232b'; c.fillRect(px, py, cw + .5, ch + .5); }
        else { c.fillStyle = '#0b2540'; c.fillRect(px, py, cw + .5, ch + .5); }
      }
      sensors.forEach(s => {
        const x = (s.x + .5) * cw, y = (s.y + .5) * ch; c.fillStyle = s.hit ? '#ff6b81' : '#6ee7ff'; c.shadowColor = c.fillStyle; c.shadowBlur = 10; c.beginPath(); c.arc(x, y, Math.max(2.5, cw * .32), 0, 7); c.fill(); c.shadowBlur = 0;
      });
      waves.forEach(wv => { c.strokeStyle = `rgba(255,107,129,${wv.a})`; c.lineWidth = 2; c.beginPath(); c.arc((wv.x + .5) * cw, (wv.y + .5) * ch, wv.r, 0, 7); c.stroke(); });
      // wind arrow
      const ax = 34, ay = 30, wx = Math.cos(st.wd * Math.PI / 180) * 20 * st.ws, wy = Math.sin(st.wd * Math.PI / 180) * 20 * st.ws;
      c.strokeStyle = '#ffc46b'; c.lineWidth = 2; c.beginPath(); c.moveTo(ax - wx, ay - wy); c.lineTo(ax + wx, ay + wy); c.stroke(); c.fillStyle = '#ffc46b'; c.beginPath(); c.arc(ax + wx, ay + wy, 3, 0, 7); c.fill();
      U.text(c, 'WIND', 14, 14, '#ffc46b', 9);
    });
    cv.cv.style.cursor = 'crosshair';
    cv.cv.addEventListener('click', e => { if (ignited) return; const r = cv.cv.getBoundingClientRect(); ignite([Math.floor((e.clientX - r.left) / r.width * COLS), Math.floor((e.clientY - r.top) / r.height * ROWS)]); });
    const box = h('div'); out.append(box);

    function reset(keep) {
      F = core.fireInit(COLS, ROWS, st.density, st.seed); alert = null; waves = []; ignited = false; sensors = [];
      const R = U.mulberry(77), n = st.sensors, gc = Math.max(1, Math.ceil(Math.sqrt(n * COLS / ROWS))), gr = Math.max(1, Math.ceil(n / gc));
      for (let i = 0; i < n; i++) { const gx = i % gc, gy = Math.floor(i / gc); sensors.push({ x: Math.floor((gx + .3 + .4 * R()) / gc * COLS), y: Math.floor((gy + .3 + .4 * R()) / gr * ROWS), hit: false }); }
      summary(); cv.redraw();
    }
    function ignite(at) {
      let x, y; if (at) [x, y] = at; else { const R = Math.random; do { x = Math.floor(R() * COLS); y = Math.floor(R() * ROWS); } while (F.cells[y * COLS + x] !== 1); }
      const i = y * COLS + x; if (F.cells[i] !== 1) { x = x; return; }
      F.cells[i] = 2; F.timer[i] = 3; F.burnt = 1; ignited = true; F.t = 0;
    }
    function summary() {
      box.innerHTML = '';
      if (!ignited) { box.append(U.verdict('mid', 'Forest is quiet', 'Light a fire and watch how fast it spreads before anyone notices.')); return; }
      const pct = (F.burnt / F.trees * 100);
      box.append(alert ? U.verdict('good', `Alarm raised after ${alert.t} steps`, `${alert.burnt} trees (${(alert.burnt / F.trees * 100).toFixed(1)}% of the forest) were burning when the first node reacted.`)
        : U.verdict(st.sensors ? 'bad' : 'bad', st.sensors ? 'Fire not detected yet' : 'No sensors, nobody knows', `${F.burnt} trees burning or burnt so far.`),
        U.kv([['steps', F.t], ['burned', pct.toFixed(1) + '%'], ['nodes', st.sensors]]));
    }
    U.loop(root, (dt) => {
      cv.redraw();
      waves.forEach(w => { w.r += dt * 90; w.a -= dt * 0.7; }); waves = waves.filter(w => w.a > 0);
      if (!ignited) return; acc += dt;
      if (acc > 0.2) {
        acc = 0; core.fireStep(F, st.wd * Math.PI / 180, st.ws);
        if (!alert) for (const s of sensors) { for (let dy = -3; dy <= 3 && !s.hit; dy++) for (let dx = -3; dx <= 3; dx++) { const X = s.x + dx, Y = s.y + dy; if (X >= 0 && Y >= 0 && X < COLS && Y < ROWS && F.cells[Y * COLS + X] === 2 && Math.hypot(dx, dy) <= 3) { s.hit = true; break; } } if (s.hit) { alert = { t: F.t, burnt: F.burnt }; waves.push({ x: s.x, y: s.y, r: 4, a: 1 }, { x: s.x, y: s.y, r: 0, a: .8 }); break; } }
        if (!F.cells.includes(2)) { ignited = ignited; }
        summary();
      }
    });
    reset(); summary();
  };

  /* ====================================================================== SOC */
  core.socGen = function (R, atk) {
    const g = () => U.gauss(R);
    let fail = Math.max(0, Math.round(2 + g() * 1.3)), ports = Math.max(0, Math.round(1.5 + g() * 1.1)), sudo = R() < 0.06 ? 1 : 0;
    if (atk === 'brute') fail += 26 + Math.round(R() * 16);
    if (atk === 'scan') ports += 55 + Math.round(R() * 45);
    if (atk === 'priv') sudo += 8 + Math.round(R() * 5);
    return { fail, ports, sudo };
  };
  core.socScore = function (hist, cur) {
    let best = { z: 0, k: 'fail' };
    ['fail', 'ports', 'sudo'].forEach(k => {
      const w = hist.slice(-30).map(b => b[k]); if (w.length < 8) return;
      const m = w.reduce((a, b) => a + b, 0) / w.length, sd = Math.max(1, Math.sqrt(w.reduce((a, b) => a + (b - m) * (b - m), 0) / w.length)), z = (cur[k] - m) / sd;
      if (z > best.z) best = { z, k };
    });
    return best;
  };
  D.soc = function (root) {
    const { inp, out } = U.shell(root, 'Control the simulation', 'What the SOC sees');
    const st = { thr: 4.5, atk: null, left: 0 }, R = U.mulberry(21); const hist = [], scores = [], alerts = []; let acc = 0, tickN = 0;
    inp.append(h('div', { class: 'io-h' }, 'LAUNCH AN ATTACK'));
    const bt = h('div', { class: 'btns', style: 'flex-direction:column;align-items:stretch' }); inp.append(bt);
    [['brute', '🔑 SSH brute force'], ['scan', '📡 Port scan'], ['priv', '⬆ Privilege escalation']].forEach(([k, l]) => U.button(bt, l, () => { st.atk = k; st.left = 6; }, 'ghost'));
    U.slider(inp, { label: 'Alert threshold (z-score)', min: 2, max: 10, step: 0.5, value: st.thr, fmt: v => v.toFixed(1) + 'σ', onInput: v => { st.thr = v; draw(); } });
    inp.append(h('p', { class: 'note', style: 'margin:6px 0 0' }, 'The detector compares every minute of activity with the last 30 minutes. Lower the threshold and normal noise starts to trigger false alarms.'));
    const cv = U.canvas(out, 0.4, (c, w, hh) => {
      const L = 30, T = 18, W = w - L - 8, H = hh - T - 18, N = 60, mx = 20;
      U.text(c, 'ANOMALY SCORE · last 60 minutes', 4, 11, '#6ee7ff', 9); U.grid(c, L, T, W, H, 6, 4);
      const X = i => L + i / (N - 1) * W, Y = v => T + H - Math.min(1, v / mx) * H;
      c.strokeStyle = '#ffc46b'; c.setLineDash([5, 4]); c.beginPath(); c.moveTo(L, Y(st.thr)); c.lineTo(L + W, Y(st.thr)); c.stroke(); c.setLineDash([]);
      U.text(c, 'threshold', L + W, Y(st.thr) - 4, '#ffc46b', 9, 'right');
      const off = N - scores.length; c.strokeStyle = '#9b7bff'; c.lineWidth = 1.8; c.beginPath();
      scores.forEach((s, i) => { const x = X(off + i), y = Y(s.z); i ? c.lineTo(x, y) : c.moveTo(x, y); }); c.stroke();
      scores.forEach((s, i) => { if (s.z >= st.thr) { c.fillStyle = '#ff6b81'; c.beginPath(); c.arc(X(off + i), Y(s.z), 4, 0, 7); c.fill(); } });
    });
    const log = h('div', { class: 'logbox', style: 'margin-top:12px' }); out.append(log);
    const box = h('div'); out.append(box);
    const ips = () => '203.0.113.' + (10 + Math.floor(R() * 90));
    function line(txt, cls) { const d = h('div', { class: cls || '' }, txt); log.append(d); while (log.children.length > 9) log.firstChild.remove(); }
    function tick() {
      tickN++; if (st.left > 0) { st.left--; if (!st.left) st.atk = null; }
      const b = core.socGen(R, st.atk); const sc = core.socScore(hist, b); hist.push(b); scores.push(sc); if (scores.length > 60) { scores.shift(); }
      const ts = String(Math.floor(tickN / 60) % 24).padStart(2, '0') + ':' + String(tickN % 60).padStart(2, '0');
      if (st.atk === 'brute') line(`${ts} sshd[2231]: Failed password for invalid user admin from ${ips()} port ${40000 + Math.floor(R() * 20000)} ssh2 (+${b.fail})`, 'bad');
      else if (st.atk === 'scan') line(`${ts} kernel: SYN scan from 198.51.100.7, ${b.ports} distinct ports in 60s`, 'bad');
      else if (st.atk === 'priv') line(`${ts} sudo: www-data : COMMAND=/bin/bash ; USER=root (x${b.sudo})`, 'bad');
      else line(`${ts} sshd[1190]: Accepted publickey for deploy from 10.0.0.${2 + Math.floor(R() * 20)} (${b.fail} failed, ${b.ports} ports probed)`);
      if (sc.z >= st.thr) { const what = { fail: 'Brute-force login attempts', ports: 'Port scanning', sudo: 'Privilege escalation' }[sc.k]; alerts.push({ ts, what, z: sc.z, real: !!st.atk }); line(`${ts} ALERT  ${what} suspected (score ${sc.z.toFixed(1)})`, 'warn'); }
      draw();
    }
    function draw() {
      cv.redraw(); box.innerHTML = '';
      const last = alerts[alerts.length - 1], fa = alerts.filter(a => !a.real).length;
      box.append(last ? U.verdict(last.real ? 'bad' : 'mid', `Last alert · ${last.what}`, `${last.ts}, score ${last.z.toFixed(1)}σ${last.real ? ', a real attack' : ', a false alarm'}`) : U.verdict('good', 'All quiet', 'Nothing above the threshold yet.'),
        U.kv([['alerts raised', alerts.length], ['false alarms', fa], ['minutes watched', tickN]]));
    }
    for (let i = 0; i < 40; i++) { const b = core.socGen(R, null), sc = core.socScore(hist, b); hist.push(b); scores.push(sc); tickN++; }
    draw();
    U.loop(root, dt => { acc += dt; if (acc > 0.55) { acc = 0; tick(); } });
  };

  /* ================================================================== LORAWAN */
  const CTRL = [
    ['tls', 'ns', 'TLS on the gateway to network-server backhaul'], ['fw', 'ns', 'Firewall: only the required ports are open'], ['patch', 'ns', 'OS and packages kept patched'],
    ['creds', 'ns', 'Default admin credentials removed'], ['rate', 'ns', 'Rate limiting on join requests and uplinks'],
    ['hsm', 'js', 'Root keys in secure storage (HSM or secure element)'], ['mtls', 'js', 'Mutual authentication between network and join server'], ['nonce', 'js', 'Join-request replay protection (DevNonce tracking)'],
    ['tokens', 'as', 'Least-privilege API tokens'], ['valid', 'as', 'Input validation in the payload decoder'], ['log', 'as', 'Audit logging and alerting']
  ];
  const ATK = [
    ['Sniff the gateway backhaul', 'tls', 'traffic is encrypted in transit'], ['Replay a captured join request', 'nonce', 'DevNonce tracking rejects the replay'],
    ['Log in to the network server with default credentials', 'creds', 'no default account to abuse'], ['Steal root keys from the join server disk', 'hsm', 'keys never leave secure storage'],
    ['Read every device through an over-privileged API token', 'tokens', 'tokens only see what they need'], ['Send a malicious payload to the decoder', 'valid', 'input is validated and rejected'],
    ['Flood the server with join requests', 'rate', 'rate limiting absorbs the flood'], ['Exploit a known CVE in unpatched software', 'patch', 'the hole is already patched'],
    ['Impersonate the join server to the network server', 'mtls', 'both sides must prove their identity'], ['Stay hidden for weeks after getting in', 'log', 'audit logs raise the alarm']
  ];
  D.lorawan = function (root) {
    const { inp, out } = U.shell(root, 'Harden the servers', 'Attack simulation');
    const on = {}; CTRL.forEach(c => on[c[0]] = false);
    const names = { ns: 'Network server', js: 'Join server', as: 'Application server' }, sw = {};
    const bt = h('div', { class: 'btns' }); inp.append(bt);
    U.button(bt, 'Factory defaults', () => all(false), 'ghost'); U.button(bt, 'Harden everything', () => all(true));
    ['ns', 'js', 'as'].forEach(s => {
      inp.append(h('div', { class: 'io-h', style: 'margin:14px 0 4px' }, names[s].toUpperCase()));
      CTRL.filter(c => c[1] === s).forEach(c => { sw[c[0]] = U.toggle(inp, c[2], false, v => { on[c[0]] = v; update(); }); });
    });
    const bars = h('div'); out.append(bars);
    const tbl = h('table', { class: 't' }); out.append(tbl);
    const box = h('div'); out.append(box);
    function all(v) { CTRL.forEach(c => { on[c[0]] = v; sw[c[0]].set(v); }); update(); }
    function update() {
      bars.innerHTML = '';
      ['ns', 'js', 'as'].forEach(s => { const cs = CTRL.filter(c => c[1] === s), n = cs.filter(c => on[c[0]]).length, p = Math.round(n / cs.length * 100); bars.append(h('div', { class: 'row', style: 'margin-bottom:2px' }, h('label', { style: 'margin-bottom:4px' }, h('span', null, names[s]), h('b', null, p + '%'))), h('div', { class: 'bar' + (p < 50 ? ' red' : ''), style: 'margin:0 0 12px' }, h('i', { style: 'width:' + p + '%' }))); });
      tbl.innerHTML = ''; tbl.append(h('tr', null, h('th', null, 'Attack'), h('th', null, 'Result')));
      let blocked = 0;
      ATK.forEach(a => { const ok = on[a[1]]; if (ok) blocked++; tbl.append(h('tr', null, h('td', null, a[0], ok ? h('small', { style: 'display:block;color:var(--dim)' }, a[2]) : null), h('td', null, h('span', { class: 'badge ' + (ok ? 'ok' : 'no') }, ok ? 'BLOCKED' : 'SUCCEEDS')))); });
      box.innerHTML = ''; box.append(U.verdict(blocked === ATK.length ? 'good' : blocked > 4 ? 'mid' : 'bad', `${blocked} of ${ATK.length} attacks blocked`, blocked === ATK.length ? 'Every server in the chain is hardened.' : 'Each control you switch on closes one door.'));
    }
    update();
  };
})();
