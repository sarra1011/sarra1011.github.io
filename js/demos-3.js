/* Demos 3/3: Robot odometry, Quantum simulator, Retinopathy class imbalance */
(function () {
  const G = typeof window !== 'undefined' ? window : globalThis;
  const D = G.Demos, U = D.ui, core = D.core, h = U.h;

  /* ================================================================== ROBOT */
  core.drive = function (p) {
    const R = U.mulberry(p.seed), ds = 0.5, pts = [[0, 0]]; let x = 0, y = 0, th = 0, left = 0, right = 0;
    const m = p.mismatch / 100;
    for (let side = 0; side < 4; side++) {
      const target = side * Math.PI / 2, n = Math.round(p.side / ds);
      for (let i = 0; i < n; i++) {
        th += m / p.wb * ds + 0.0012 * U.gauss(R);
        if (p.gyro) th += (target - th) * 0.22;
        x += Math.cos(th) * ds; y += Math.sin(th) * ds; left += ds * (1 - m / 2); right += ds * (1 + m / 2); pts.push([x, y]);
      }
      const tgt = (side + 1) * Math.PI / 2;
      th = p.gyro ? tgt + 0.004 * U.gauss(R) : th + Math.PI / 2 + p.turnErr * Math.PI / 180 + 0.008 * U.gauss(R);
      for (let k = 1; k <= 6; k++) pts.push([x, y]);
    }
    return { pts, x, y, err: Math.hypot(x, y), head: ((th - 2 * Math.PI) * 180 / Math.PI), left, right };
  };

  D.robot = function (root) {
    const { inp, out } = U.shell(root, 'Tune the robot', 'Where it really ends up');
    const st = { side: 50, mismatch: 2, turnErr: 3, wb: 9.6, gyro: false, seed: 4 }; let res, k = 0, playing = false;
    U.slider(inp, { label: 'Side of the square', min: 20, max: 100, step: 5, value: st.side, fmt: v => v + ' cm', onInput: v => { st.side = v; go(); } });
    U.slider(inp, { label: 'Right wheel faster than left by', min: -5, max: 5, step: 0.1, value: st.mismatch, fmt: v => v.toFixed(1) + '%', onInput: v => { st.mismatch = v; go(); } });
    U.slider(inp, { label: 'Error on each 90° turn', min: -8, max: 8, step: 0.5, value: st.turnErr, fmt: v => v.toFixed(1) + '°', onInput: v => { st.turnErr = v; go(); } });
    U.slider(inp, { label: 'Distance between wheels', min: 7, max: 12, step: 0.1, value: st.wb, fmt: v => v.toFixed(1) + ' cm', onInput: v => { st.wb = v; go(); } });
    U.toggle(inp, 'Correct heading with the gyroscope', false, v => { st.gyro = v; go(); });
    U.button(inp, '↻ Run again', () => { st.seed++; go(); }, 'ghost');
    inp.append(h('p', { class: 'note', style: 'margin:14px 0 0' }, 'Dead-reckoning integrates wheel motion into a position, so tiny errors add up. The gyroscope gives the robot an independent sense of heading.'));
    const cv = U.canvas(out, 0.82, (c, w, hh) => {
      if (!res) return; const all = res.pts.concat([[0, 0], [st.side, 0], [st.side, st.side], [0, st.side]]);
      let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9; all.forEach(p => { x0 = Math.min(x0, p[0]); x1 = Math.max(x1, p[0]); y0 = Math.min(y0, p[1]); y1 = Math.max(y1, p[1]); });
      const pad = 34, sc = Math.min((w - 2 * pad) / (x1 - x0 || 1), (hh - 2 * pad) / (y1 - y0 || 1)), ox = (w - (x1 - x0) * sc) / 2 - x0 * sc, oy = (hh + (y1 - y0) * sc) / 2 + y0 * sc;
      const X = v => ox + v * sc, Y = v => oy - v * sc;
      U.grid(c, 0, 0, w, hh, 10, 7);
      c.strokeStyle = 'rgba(108,240,176,.7)'; c.setLineDash([6, 5]); c.lineWidth = 1.5; c.beginPath(); [[0, 0], [st.side, 0], [st.side, st.side], [0, st.side], [0, 0]].forEach((p, i) => i ? c.lineTo(X(p[0]), Y(p[1])) : c.moveTo(X(p[0]), Y(p[1]))); c.stroke(); c.setLineDash([]);
      U.text(c, 'ideal square', X(0) + 6, Y(st.side) - 8, '#6cf0b0', 10);
      const upto = Math.min(k, res.pts.length - 1);
      const g = c.createLinearGradient(0, 0, w, 0); g.addColorStop(0, '#6ee7ff'); g.addColorStop(1, '#ff7bd5');
      c.strokeStyle = g; c.lineWidth = 3; c.lineJoin = 'round'; c.beginPath(); for (let i = 0; i <= upto; i++) { const p = res.pts[i]; i ? c.lineTo(X(p[0]), Y(p[1])) : c.moveTo(X(p[0]), Y(p[1])); } c.stroke();
      const q = res.pts[upto], pq = res.pts[Math.max(0, upto - 3)], a = Math.atan2(-(q[1] - pq[1]), q[0] - pq[0]);
      c.save(); c.translate(X(q[0]), Y(q[1])); c.rotate(upto > 3 ? a : 0); c.fillStyle = '#fff'; c.shadowColor = '#6ee7ff'; c.shadowBlur = 14; c.beginPath(); c.roundRect ? c.roundRect(-9, -7, 18, 14, 4) : c.rect(-9, -7, 18, 14); c.fill(); c.shadowBlur = 0; c.fillStyle = '#ff7bd5'; c.fillRect(5, -3, 4, 6); c.restore();
      c.fillStyle = '#ffc46b'; c.beginPath(); c.arc(X(0), Y(0), 4, 0, 7); c.fill(); U.text(c, 'start', X(0) + 8, Y(0) + 14, '#ffc46b', 10);
    });
    const box = h('div'); out.append(box);
    function go() { res = core.drive(st); k = 0; playing = true; show(); }
    function show() {
      box.innerHTML = ''; const finished = k >= res.pts.length - 1;
      box.append(U.verdict(res.err < 2 ? 'good' : res.err < 8 ? 'mid' : 'bad', finished ? `Ended ${res.err.toFixed(1)} cm from the start` : 'Driving…', finished ? `Heading off by ${res.head.toFixed(1)}° after four sides.` : null),
        U.kv([['left wheel', res.left.toFixed(1) + ' cm'], ['right wheel', res.right.toFixed(1) + ' cm'], ['heading error', res.head.toFixed(1) + '°']]));
    }
    U.loop(root, () => { if (playing) { k += Math.max(2, Math.round(res.pts.length / 160)); if (k >= res.pts.length - 1) { k = res.pts.length - 1; playing = false; show(); } } cv.redraw(); });
    go();
  };

  /* ================================================================= QUANTUM */
  const S2 = Math.SQRT1_2;
  const GATES = { H: [[S2, 0], [S2, 0], [S2, 0], [-S2, 0]], X: [[0, 0], [1, 0], [1, 0], [0, 0]], Z: [[1, 0], [0, 0], [0, 0], [-1, 0]], S: [[1, 0], [0, 0], [0, 0], [0, 1]] };
  core.qInit = () => ({ re: [1, 0, 0, 0], im: [0, 0, 0, 0] });
  core.qApply = function (s, op) {
    const re = s.re.slice(), im = s.im.slice();
    if (op.g === 'CNOT') {
      const c = op.c, t = op.t; for (let i = 0; i < 4; i++) if ((i >> c) & 1 && !((i >> t) & 1)) { const j = i | (1 << t); [re[i], re[j]] = [re[j], re[i]]; [im[i], im[j]] = [im[j], im[i]]; }
    } else if (op.g === 'CZ') { re[3] = -re[3]; im[3] = -im[3]; }
    else {
      const m = GATES[op.g], t = op.t;
      for (let i = 0; i < 4; i++) if (!((i >> t) & 1)) {
        const j = i | (1 << t), ar = re[i], ai = im[i], br = re[j], bi = im[j];
        const mul = (m0, xr, xi) => [m0[0] * xr - m0[1] * xi, m0[0] * xi + m0[1] * xr];
        const a0 = mul(m[0], ar, ai), a1 = mul(m[1], br, bi), b0 = mul(m[2], ar, ai), b1 = mul(m[3], br, bi);
        re[i] = a0[0] + a1[0]; im[i] = a0[1] + a1[1]; re[j] = b0[0] + b1[0]; im[j] = b0[1] + b1[1];
      }
    }
    return { re, im };
  };
  core.qRun = ops => ops.reduce((s, o) => core.qApply(s, o), core.qInit());
  const OPN = o => o.g === 'CNOT' ? 'CNOT ' + o.c + '→' + o.t : o.g === 'CZ' ? 'CZ' : o.g + ' q' + o.t;
  const BELL = [{ g: 'H', t: 0 }, { g: 'CNOT', c: 0, t: 1 }];
  const GROVER = [{ g: 'H', t: 0 }, { g: 'H', t: 1 }, { g: 'CZ' }, { g: 'H', t: 0 }, { g: 'H', t: 1 }, { g: 'X', t: 0 }, { g: 'X', t: 1 }, { g: 'CZ' }, { g: 'X', t: 0 }, { g: 'X', t: 1 }, { g: 'H', t: 0 }, { g: 'H', t: 1 }];

  D.quantum = function (root) {
    const { inp, out } = U.shell(root, 'Build a circuit', 'The quantum state');
    let ops = [], shots = null; const R = U.mulberry(Date.now() & 0xffff);
    inp.append(h('div', { class: 'io-h' }, 'ADD A GATE'));
    const gw = h('div', { class: 'chips', style: 'margin-bottom:14px' }); inp.append(gw);
    [['H q0', { g: 'H', t: 0 }], ['H q1', { g: 'H', t: 1 }], ['X q0', { g: 'X', t: 0 }], ['X q1', { g: 'X', t: 1 }], ['Z q0', { g: 'Z', t: 0 }], ['Z q1', { g: 'Z', t: 1 }], ['S q0', { g: 'S', t: 0 }], ['S q1', { g: 'S', t: 1 }], ['CNOT 0→1', { g: 'CNOT', c: 0, t: 1 }], ['CNOT 1→0', { g: 'CNOT', c: 1, t: 0 }], ['CZ', { g: 'CZ' }]]
      .forEach(([l, o]) => { const b = h('button', { class: 'chip', type: 'button' }, l); b.addEventListener('click', () => { ops.push(o); upd(); }); gw.append(b); });
    inp.append(h('div', { class: 'io-h' }, 'OR LOAD A FAMOUS ONE'));
    const pw = h('div', { class: 'btns' }); inp.append(pw);
    U.button(pw, 'Bell state', () => { ops = BELL.slice(); upd(); }, 'ghost'); U.button(pw, "Grover's search", () => { ops = GROVER.slice(); upd(); }, 'ghost');
    const cw = h('div', { class: 'btns' }); inp.append(cw);
    U.button(cw, '↶ Undo', () => { ops.pop(); upd(); }, 'ghost'); U.button(cw, 'Clear', () => { ops = []; upd(); }, 'ghost');
    const hint = h('p', { class: 'note', style: 'margin:10px 0 0' }); inp.append(hint);

    const circ = U.canvas(out, 0.2, (c, w, hh) => {
      const ys = [hh * 0.3, hh * 0.72], x0 = 44, step = Math.min(46, (w - x0 - 14) / Math.max(ops.length, 6));
      U.text(c, '|0⟩', 8, ys[0] + 4, '#98a1d1', 12); U.text(c, '|0⟩', 8, ys[1] + 4, '#98a1d1', 12);
      c.strokeStyle = 'rgba(150,170,255,.5)'; c.lineWidth = 1.4; ys.forEach(y => { c.beginPath(); c.moveTo(x0 - 8, y); c.lineTo(w - 6, y); c.stroke(); });
      ops.forEach((o, i) => {
        const x = x0 + step * (i + 0.5);
        if (o.g === 'CNOT' || o.g === 'CZ') {
          const cc = o.g === 'CZ' ? 0 : o.c, tt = o.g === 'CZ' ? 1 : o.t;
          c.strokeStyle = '#ff7bd5'; c.lineWidth = 2; c.beginPath(); c.moveTo(x, ys[cc]); c.lineTo(x, ys[tt]); c.stroke(); c.fillStyle = '#ff7bd5'; c.beginPath(); c.arc(x, ys[cc], 4.5, 0, 7); c.fill();
          if (o.g === 'CZ') { c.beginPath(); c.arc(x, ys[tt], 4.5, 0, 7); c.fill(); } else { c.strokeStyle = '#ff7bd5'; c.beginPath(); c.arc(x, ys[tt], 9, 0, 7); c.moveTo(x - 9, ys[tt]); c.lineTo(x + 9, ys[tt]); c.moveTo(x, ys[tt] - 9); c.lineTo(x, ys[tt] + 9); c.stroke(); }
        } else { const y = ys[o.t]; c.fillStyle = '#10163b'; c.strokeStyle = '#6ee7ff'; c.lineWidth = 1.6; c.fillRect(x - 11, y - 11, 22, 22); c.strokeRect(x - 11, y - 11, 22, 22); U.text(c, o.g, x, y + 4, '#fff', 12, 'center'); }
      });
    });
    const probs = h('div', { style: 'margin-top:14px' }); out.append(probs);
    const btn = h('div', { class: 'btns', style: 'margin-top:10px' }); out.append(btn);
    U.button(btn, '🎲 Measure 1024 times', () => { const s = core.qRun(ops), p = s.re.map((r, i) => r * r + s.im[i] * s.im[i]); const cnt = [0, 0, 0, 0]; for (let i = 0; i < 1024; i++) { let r = R(), k = 0; while (k < 3 && r > p[k]) { r -= p[k]; k++; } cnt[k]++; } shots = cnt; upd(); });
    const box = h('div'); out.append(box);

    function upd() {
      circ.redraw(); const s = core.qRun(ops), p = s.re.map((r, i) => r * r + s.im[i] * s.im[i]);
      if (!ops.length) shots = null;
      probs.innerHTML = '';
      ['|00⟩', '|01⟩', '|10⟩', '|11⟩'].forEach((l, i) => {
        const ph = Math.atan2(s.im[i], s.re[i]) * 180 / Math.PI, amp = Math.sqrt(p[i]);
        probs.append(h('div', { style: 'margin-bottom:8px' }, h('div', { class: 'row', style: 'margin:0' }, h('label', { style: 'margin:0 0 4px' }, h('span', { class: 'mono' }, l + (p[i] > 1e-6 ? `  amplitude ${amp.toFixed(2)}, phase ${Math.round(ph)}°` : '')), h('b', null, (p[i] * 100).toFixed(0) + '%' + (shots ? `  ·  measured ${shots[i]}` : '')))),
          h('div', { class: 'bar', style: 'margin:0' }, h('i', { style: `width:${p[i] * 100}%;background:hsl(${(ph + 360) % 360},85%,62%)` }))));
      });
      const bell = p[0] > .49 && p[3] > .49 && p[1] < .01 && p[2] < .01, gr = p[3] > .99, sup = p.filter(v => v > .2).length;
      box.innerHTML = '';
      box.append(!ops.length ? U.verdict('mid', 'Both qubits start in |00⟩', 'Add a Hadamard (H) to put a qubit in superposition.')
        : bell ? U.verdict('good', 'Entangled: a Bell state', 'You only ever measure 00 or 11. Looking at one qubit instantly tells you the other.')
          : gr ? U.verdict('good', "Grover found the marked item |11⟩", 'One query amplified the right answer from 25% to 100%.')
            : sup > 1 ? U.verdict('mid', 'Superposition', 'The state is a mix of several outcomes until you measure.') : U.verdict('mid', 'A definite basis state', 'No superposition yet.'));
      hint.textContent = ops.length ? 'Circuit: ' + ops.map(OPN).join(' → ') : 'Hint: try H q0 then CNOT 0→1.';
    }
    upd();
  };

  /* ================================================================= RETINA */
  const CLS = ['No DR', 'Mild', 'Moderate', 'Severe', 'Proliferative'], CNT = [1805, 370, 999, 193, 295];
  core.cbw = function (counts, beta) {
    const w = counts.map(n => beta >= 1 ? 1 / n : (1 - beta) / (1 - Math.pow(beta, n))), s = w.reduce((a, b) => a + b, 0); return w.map(x => x / s * counts.length);
  };
  core.focal = (p, g) => -Math.pow(1 - p, g) * Math.log(p);
  D.retina = function (root) {
    const { inp, out } = U.shell(root, 'Choose the loss recipe', 'What the model feels');
    const st = { s: 3, g: 2, e: 0.1, p: 0.9 };
    const beta = () => 1 - Math.pow(10, -st.s);
    U.slider(inp, { label: 'Class-balanced weighting β', min: 0, max: 4, step: 0.05, value: st.s, fmt: v => (1 - Math.pow(10, -v)).toFixed(4), onInput: v => { st.s = v; upd(); } });
    U.slider(inp, { label: 'Focal loss γ (0 = plain cross-entropy)', min: 0, max: 5, step: 0.1, value: st.g, fmt: v => v.toFixed(1), onInput: v => { st.g = v; upd(); } });
    U.slider(inp, { label: 'Label smoothing ε', min: 0, max: 0.3, step: 0.01, value: st.e, fmt: v => v.toFixed(2), onInput: v => { st.e = v; upd(); } });
    U.slider(inp, { label: 'Model confidence p on the true class', min: 0.05, max: 0.99, step: 0.01, value: st.p, fmt: v => Math.round(v * 100) + '%', onInput: v => { st.p = v; upd(); } });
    inp.append(h('div', { class: 'io-h', style: 'margin-top:16px' }, 'FOUR CLINICAL DOMAINS TO GENERALIZE ACROSS'));
    inp.append(h('div', { class: 'chips' }, ['APTOS', 'EyePACS', 'Messidor', 'Messidor-2'].map(x => h('span', { class: 'chip' }, x))));
    const w = h('div'); out.append(h('div', { class: 'io-h' }, '1 · HOW OFTEN EACH GRADE APPEARS vs THE WEIGHT IT GETS'), w);
    out.append(h('div', { class: 'io-h', style: 'margin-top:18px' }, '2 · FOCAL LOSS DOWN-WEIGHTS EASY SAMPLES'));
    const fc = U.canvas(out, 0.5, (c, W, H) => {
      const L = 34, T = 12, Wd = W - L - 10, Hh = H - T - 24, X = p => L + (p - 0.02) / 0.97 * Wd, mx = core.focal(0.02, 0) ; const Y = v => T + Hh - Math.min(1, v / 3.2) * Hh;
      U.grid(c, L, T, Wd, Hh, 5, 4);
      [[0, '#98a1d1', 'cross-entropy'], [st.g, '#6ee7ff', 'focal γ=' + st.g.toFixed(1)]].forEach(([g, col, nm], q) => {
        c.strokeStyle = col; c.lineWidth = 2.2; c.beginPath(); for (let i = 0; i <= 120; i++) { const p = 0.02 + i / 120 * 0.97, x = X(p), y = Y(core.focal(p, g)); i ? c.lineTo(x, y) : c.moveTo(x, y); } c.stroke();
        c.fillStyle = col; c.fillRect(L + 8 + q * 120, T + 6, 10, 3); U.text(c, nm, L + 22 + q * 120, T + 10, col, 10);
      });
      c.strokeStyle = 'rgba(255,196,107,.8)'; c.setLineDash([4, 4]); c.beginPath(); c.moveTo(X(st.p), T); c.lineTo(X(st.p), T + Hh); c.stroke(); c.setLineDash([]);
      c.fillStyle = '#ffc46b'; c.beginPath(); c.arc(X(st.p), Y(core.focal(st.p, st.g)), 4.5, 0, 7); c.fill();
      U.text(c, 'loss', 4, T + 10, null, 9); U.text(c, 'confidence in the right class →', L + Wd, H - 6, null, 9, 'right');
    });
    out.append(h('div', { class: 'io-h', style: 'margin:18px 0 8px' }, '3 · LABEL SMOOTHING SOFTENS THE TARGET (TRUE CLASS: SEVERE)'));
    const ls = h('div', { class: 'kv', style: 'margin-top:0' }); out.append(ls);
    const box = h('div'); out.append(box);
    function upd() {
      const wt = core.cbw(CNT, beta()), mx = Math.max(...CNT), mw = Math.max(...wt); w.innerHTML = '';
      CLS.forEach((n, i) => w.append(h('div', { style: 'display:grid;grid-template-columns:104px 1fr 56px;gap:10px;align-items:center;margin-bottom:6px;font:12px var(--mono);color:var(--dim)' },
        h('span', null, n), h('div', null, h('div', { class: 'bar', style: 'margin:0 0 3px;height:6px' }, h('i', { style: `width:${CNT[i] / mx * 100}%;background:#6c76c8` })), h('div', { class: 'bar', style: 'margin:0;height:6px' }, h('i', { style: `width:${wt[i] / mw * 100}%` }))), h('b', { style: 'color:#fff;font-weight:500' }, '×' + wt[i].toFixed(2)))));
      fc.redraw(); ls.innerHTML = '';
      CLS.forEach((n, i) => ls.append(h('div', null, n, h('b', null, (i === 3 ? 1 - st.e : st.e / 4).toFixed(3)))));
      const easy = wt[0] * core.focal(0.8, st.g), hard = wt[3] * core.focal(0.3, st.g), ce = core.focal(0.8, 0) / core.focal(0.3, 0);
      box.innerHTML = ''; box.append(U.verdict('good', `An easy "No DR" sample now counts ${(hard / easy).toFixed(0)}× less than a hard "Severe" one`, `Comparing a sample the model gets right with 80% confidence against a "Severe" one it gets right with 30%. With plain cross-entropy and no weighting the gap would be ${(1 / ce).toFixed(0)}×.`));
    }
    upd();
  };
})();
