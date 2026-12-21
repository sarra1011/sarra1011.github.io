/* Demos 1/3: Kepler, Acoustic leak, Voice agent, HydroWatch */
(function () {
  const G = typeof window !== 'undefined' ? window : globalThis;
  const D = G.Demos, U = D.ui, core = D.core, h = U.h;

  /* =================================================================== KEPLER */
  core.genCurve = function (rp, per, noisePpm, seed) {
    const R = U.mulberry(seed), n = 4320, dt = 1 / 48, t = new Float64Array(n), f = new Float64Array(n);
    const depth = Math.pow(rp * 0.00916, 2), dur = 0.54 * Math.cbrt(per / 365.25), t0 = per * 0.37;
    for (let i = 0; i < n; i++) {
      const ti = i * dt; const ph = ((ti - t0) % per + per) % per; const d = Math.min(ph, per - ph);
      const x = d / (dur / 2); const sh = x < 1 ? (x < 0.8 ? 1 : (1 - x) / 0.2) : 0;
      t[i] = ti; f[i] = 1 - depth * sh + noisePpm * 1e-6 * U.gauss(R);
    }
    return { t, f, depth, dur, t0, per, n, dt };
  };
  core.bls = function (c) {
    const t0 = c.t, f0 = c.f, n0 = c.n, m = n0 >> 1, t = new Float64Array(m), f = new Float64Array(m), n = m;   // search on hourly bins
    for (let i = 0; i < m; i++) { t[i] = (t0[2 * i] + t0[2 * i + 1]) / 2; f[i] = (f0[2 * i] + f0[2 * i + 1]) / 2; }
    let mean = 0; for (let i = 0; i < n; i++) mean += f[i]; mean /= n;
    const dd = []; for (let i = 1; i < n; i++) dd.push(Math.abs(f[i] - f[i - 1])); dd.sort((a, b) => a - b);
    const sigma = dd[dd.length >> 1] * 1.0483, T = t[n - 1] - t[0], Pmax = 45;
    const ps = [], snrs = [], sum = new Float64Array(400), cnt = new Float64Array(400), cs = new Float64Array(802), cc = new Float64Array(802);
    let best = { snr: 0, P: 0.8, depth: 0, phase: 0 }, P = 0.8;
    while (P <= Pmax) {
      const dur = 0.54 * Math.cbrt(P / 365.25), q = dur / P, nb = Math.max(40, Math.min(400, Math.round(4 / q)));
      sum.fill(0, 0, nb); cnt.fill(0, 0, nb);
      for (let k = 0; k < n; k++) { const b = ((t[k] % P) / P * nb) | 0; sum[b] += f[k] - mean; cnt[b]++; }
      cs[0] = 0; cc[0] = 0; for (let i = 0; i < 2 * nb; i++) { cs[i + 1] = cs[i] + sum[i % nb]; cc[i + 1] = cc[i] + cnt[i % nb]; }
      const w0 = Math.max(1, Math.round(q * nb)); let bs = 0, bd = 0, bph = 0;
      for (let w = Math.max(1, w0 - 1); w <= w0 + 1; w++) for (let s = 0; s < nb; s++) {
        const S = cs[s + w] - cs[s], C = cc[s + w] - cc[s]; if (C < 6) continue;
        const dp = -S / C, sn = dp * Math.sqrt(C) / sigma; if (sn > bs) { bs = sn; bd = dp; bph = (s + w / 2) / nb; }
      }
      ps.push(P); snrs.push(bs); if (bs > best.snr) best = { snr: bs, P, depth: bd, phase: bph };
      P *= 1 + Math.max(4e-4, 0.4 * dur / T);
    }
    // refine the depth with a direct in-transit versus out-of-transit comparison
    { const dur = 0.54 * Math.cbrt(best.P / 365.25); let si = 0, ni = 0, so = 0, no = 0;
      for (let k = 0; k < n0; k++) { let ph = (t0[k] % best.P) / best.P - best.phase + 0.5; ph -= Math.floor(ph); const d = Math.abs(ph - 0.5) * best.P; if (d < dur * 0.4) { si += f0[k]; ni++; } else { so += f0[k]; no++; } }
      if (ni > 3) best.depth = so / no - si / ni; }
    return { ps: Float64Array.from(ps), snr: Float64Array.from(snrs), best, sigma, mean };
  };
  core.fold = function (c, P, phase, nb) {
    const s = new Float64Array(nb), k = new Float64Array(nb);
    for (let i = 0; i < c.n; i++) { let ph = (c.t[i] % P) / P - phase + 0.5; ph -= Math.floor(ph); const b = Math.min(nb - 1, Math.floor(ph * nb)); s[b] += c.f[i]; k[b]++; }
    const y = []; for (let b = 0; b < nb; b++) y.push(k[b] ? s[b] / k[b] : 1); return y;
  };

  D.kepler = function (root) {
    const { inp, out } = U.shell(root, 'Design a planet', 'What the telescope sees');
    const st = { rp: 3.2, per: 9.2, noise: 400, seed: 11 };
    let cur = null;
    const sR = U.slider(inp, { label: 'Planet radius (Earth radii)', min: 0.8, max: 14, step: 0.1, value: st.rp, fmt: v => v.toFixed(1) + ' R⊕', onInput: v => { st.rp = v; run(); } });
    const sP = U.slider(inp, { label: 'Orbital period', min: 1.5, max: 40, step: 0.1, value: st.per, fmt: v => v.toFixed(1) + ' days', onInput: v => { st.per = v; run(); } });
    const sN = U.slider(inp, { label: 'Instrument noise', min: 50, max: 1500, step: 10, value: st.noise, fmt: v => v + ' ppm', onInput: v => { st.noise = v; run(); } });
    inp.append(h('div', { class: 'io-h', style: 'margin-top:22px' }, 'PRESETS'));
    U.chips(inp, [{ l: 'Hot Jupiter', v: [11, 3.2, 400] }, { l: 'Super-Earth', v: [2.2, 12, 250] }, { l: 'Earth twin', v: [1, 38, 120] }], null, v => { st.rp = v[0]; st.per = v[1]; st.noise = v[2]; sR.set(v[0]); sP.set(v[1]); sN.set(v[2]); run(); });
    U.button(inp, '↻ New noise', () => { st.seed++; run(); }, 'ghost');

    const lcC = U.canvas(out, 0.36, (c, w, hh) => {
      if (!cur) return; const { data } = cur; const L = 44, T = 10, W = w - L - 12, H = hh - T - 28;
      const dep = data.depth, sg = st.noise * 1e-6; const lo = 1 - Math.max(dep * 1.25, sg * 3.5), hi = 1 + sg * 3.5;
      const X = t => L + t / 90 * W, Y = f => T + (hi - f) / (hi - lo) * H;
      U.grid(c, L, T, W, H, 9, 4);
      for (let k = 0; ; k++) { const tt = data.t0 + k * st.per; if (tt > 90) break; c.fillStyle = 'rgba(110,231,255,.13)'; c.fillRect(X(tt - data.dur / 2) - 1, T, Math.max(2, W * data.dur / 90), H);
        c.fillStyle = '#6ee7ff'; c.beginPath(); c.moveTo(X(tt) - 4, T); c.lineTo(X(tt) + 4, T); c.lineTo(X(tt), T + 7); c.fill(); }
      c.fillStyle = 'rgba(190,210,255,.42)';
      for (let i = 0; i < data.n; i += 1) { const y = Y(data.f[i]); if (y < T || y > T + H) continue; c.fillRect(X(data.t[i]), y, 1.3, 1.3); }
      c.strokeStyle = '#ffc46b'; c.lineWidth = 1.6; c.beginPath();                       // 6-hour averages make the dips visible
      for (let i = 0; i + 12 <= data.n; i += 12) { let m = 0; for (let j = 0; j < 12; j++) m += data.f[i + j]; m /= 12; const x = X(data.t[i + 6]), y = Math.max(T, Math.min(T + H, Y(m))); i ? c.lineTo(x, y) : c.moveTo(x, y); }
      c.stroke();
      U.text(c, '90 days', L + W, hh - 8, null, 10, 'right'); U.text(c, '0', L, hh - 8); U.text(c, 'star brightness · cyan ▼ = when the planet crosses · amber = 6-hour average', L + 8, T + 22, '#6ee7ff', 9);
      U.text(c, (1 - dep) .toFixed(4), L - 6, T + H * 0.5 + 4, null, 9, 'right');
    });
    const row = h('div', { class: 'grid2', style: 'margin-top:12px' }); out.append(row);
    const pgC = U.canvas(row, 0.78, (c, w, hh) => {
      if (!cur || !cur.b) return; const { b } = cur; const L = 30, T = 18, W = w - L - 8, H = hh - T - 26;
      U.text(c, 'PERIODOGRAM · detection strength vs period', 4, 11, '#6ee7ff', 9);
      const mx = Math.max(10, b.best.snr * 1.15), LX = P => L + Math.log(P / 0.8) / Math.log(45 / 0.8) * W, Y = v => T + H - v / mx * H;
      U.grid(c, L, T, W, H, 4, 3);
      c.strokeStyle = 'rgba(255,196,107,.7)'; c.setLineDash([4, 4]); c.beginPath(); c.moveTo(L, Y(7.1)); c.lineTo(L + W, Y(7.1)); c.stroke(); c.setLineDash([]);
      U.text(c, '7.1σ', L + W, Y(7.1) - 4, '#ffc46b', 9, 'right');
      c.strokeStyle = '#9b7bff'; c.lineWidth = 1.4; c.beginPath();
      const stp = Math.max(1, Math.floor(b.ps.length / (W * 1.5))); for (let i = 0; i < b.ps.length; i += stp) { let mi = i; for (let j = i; j < Math.min(b.ps.length, i + stp); j++) if (b.snr[j] > b.snr[mi]) mi = j; const x = LX(b.ps[mi]), y = Y(b.snr[mi]); i ? c.lineTo(x, y) : c.moveTo(x, y); } c.stroke();
      c.fillStyle = '#6ee7ff'; c.beginPath(); c.arc(LX(b.best.P), Y(b.best.snr), 4, 0, 7); c.fill();
      U.text(c, '0.8 d', L, hh - 8); U.text(c, '45 d', L + W, hh - 8, null, 10, 'right');
    });
    const fdC = U.canvas(row, 0.78, (c, w, hh) => {
      if (!cur || !cur.fold) return; const { fold, b } = cur; const L = 8, T = 18, W = w - L - 8, H = hh - T - 26;
      U.text(c, 'FOLDED AT BEST PERIOD', 4, 11, '#6ee7ff', 9);
      let lo = 9, hi = -9; fold.forEach(v => { lo = Math.min(lo, v); hi = Math.max(hi, v); }); const pad = (hi - lo) * 0.15 + 1e-6; lo -= pad; hi += pad;
      c.strokeStyle = '#6ee7ff'; c.lineWidth = 1.6; c.beginPath();
      fold.forEach((v, i) => { const x = L + i / (fold.length - 1) * W, y = T + (hi - v) / (hi - lo) * H; i ? c.lineTo(x, y) : c.moveTo(x, y); }); c.stroke();
      U.text(c, 'P = ' + b.best.P.toFixed(2) + ' d', L + W, hh - 8, null, 10, 'right');
    });
    const res = h('div'); out.append(res);

    let timer = 0;
    function run() {
      const data = core.genCurve(st.rp, st.per, st.noise, st.seed);
      cur = { data, b: cur ? cur.b : null, fold: cur ? cur.fold : null, stale: true };
      lcC.redraw(); res.style.opacity = .45;
      clearTimeout(timer); timer = setTimeout(() => detect(data), 90);
    }
    function detect(data) {
      const b = core.bls(data);
      cur = { data, b, fold: core.fold(data, b.best.P, b.best.phase, 90) };
      res.style.opacity = 1; lcC.redraw(); pgC.redraw(); fdC.redraw();
      const ok = b.best.snr >= 7.1, err = Math.abs(b.best.P - st.per) / st.per;
      const rEst = Math.sqrt(Math.max(b.best.depth, 0)) / 0.00916;
      res.innerHTML = '';
      res.append(ok
        ? U.verdict(err < 0.03 || Math.abs(b.best.P / 2 - st.per) / st.per < .03 ? 'good' : 'mid', `Planet candidate · SNR ${b.best.snr.toFixed(1)}σ`, `Recovered period ${b.best.P.toFixed(2)} d (true ${st.per.toFixed(1)} d), radius ≈ ${rEst.toFixed(1)} R⊕`)
        : U.verdict('bad', `No clear transit · SNR ${b.best.snr.toFixed(1)}σ`, 'Below the 7.1σ detection threshold: the planet is lost in the noise. Lower the noise or pick a bigger planet.'),
        U.kv([['transit depth', Math.round(data.depth * 1e6) + ' ppm'], ['transit lasts', (data.dur * 24).toFixed(1) + ' h'], ['transits seen', Math.floor((90 - data.t0) / st.per) + 1]]));
    }
    run();
  };

  /* ============================================================ ACOUSTIC LEAK */
  core.fft = function (re, im) {
    const n = re.length;
    for (let i = 1, j = 0; i < n; i++) { let bit = n >> 1; for (; j & bit; bit >>= 1) j ^= bit; j ^= bit; if (i < j) { let t = re[i]; re[i] = re[j]; re[j] = t; t = im[i]; im[i] = im[j]; im[j] = t; } }
    for (let len = 2; len <= n; len <<= 1) {
      const ang = -2 * Math.PI / len, wr = Math.cos(ang), wi = Math.sin(ang), half = len >> 1;
      for (let i = 0; i < n; i += len) {
        let cr = 1, ci = 0;
        for (let j = 0; j < half; j++) {
          const a = i + j, b = a + half, vr = re[b] * cr - im[b] * ci, vi = re[b] * ci + im[b] * cr;
          re[b] = re[a] - vr; im[b] = im[a] - vi; re[a] += vr; im[a] += vi;
          const nr = cr * wr - ci * wi; ci = cr * wi + ci * wr; cr = nr;
        }
      }
    }
  };
  core.synth = function (kind, noise, seed, sr, N) {
    const R = U.mulberry(seed), x = new Float32Array(N), amb = new Float32Array(N);
    let lp = 0; for (let i = 0; i < N; i++) { lp += (U.gauss(R) - lp) * 0.03; amb[i] = lp * 1.4 + 0.05 * Math.sin(2 * Math.PI * 50 * i / sr); }
    function band(f0, Q, rms) {
      const w0 = 2 * Math.PI * f0 / sr, al = Math.sin(w0) / (2 * Q), a0 = 1 + al, b0 = al / a0, b2 = -al / a0, a1 = -2 * Math.cos(w0) / a0, a2 = (1 - al) / a0;
      let src = new Float32Array(N); for (let i = 0; i < N; i++) src[i] = U.gauss(R);
      for (let pass = 0; pass < 2; pass++) {
        const y = new Float32Array(N); let x1 = 0, x2 = 0, y1 = 0, y2 = 0;
        for (let i = 0; i < N; i++) { const v = b0 * src[i] + b2 * x2 - a1 * y1 - a2 * y2; x2 = x1; x1 = src[i]; y2 = y1; y1 = v; y[i] = v; }
        src = y;
      }
      let e = 0; for (let i = 0; i < N; i++) e += src[i] * src[i]; const g = rms / Math.sqrt(e / N); for (let i = 0; i < N; i++) src[i] *= g; return src;
    }
    if (kind === 'quiet') {
      for (let i = 0; i < N; i++) x[i] = amb[i] * 0.5;
      for (let k = 0; k < 3; k++) { const p = Math.floor(R() * (N - 200)); for (let j = 0; j < 90; j++) x[p + j] += 0.55 * Math.exp(-j / 14) * Math.cos(2 * Math.PI * 2500 * j / sr + k); }
    } else if (kind === 'pump') {
      for (let i = 0; i < N; i++) { let s = 0; for (let k = 1; k <= 10; k++) s += 0.14 / Math.pow(k, 0.7) * Math.sin(2 * Math.PI * 60 * k * i / sr + k); x[i] = amb[i] * 0.4 + s; }
    } else {
      const b = kind === 'small' ? band(1300, 1.4, 0.14) : band(1100, 0.7, 0.34);
      for (let i = 0; i < N; i++) x[i] = amb[i] * 0.5 + b[i];
    }
    for (let i = 0; i < N; i++) x[i] += noise * U.gauss(R);
    return x;
  };
  core.analyze = function (x, sr) {
    const NF = 1024, hop = 512, frames = Math.floor((x.length - NF) / hop) + 1, psd = new Float64Array(NF / 2), bandE = [];
    const re = new Float64Array(NF), im = new Float64Array(NF), win = new Float64Array(NF); for (let i = 0; i < NF; i++) win[i] = 0.5 - 0.5 * Math.cos(2 * Math.PI * i / (NF - 1));
    const lo = Math.round(500 / (sr / NF)), hi = Math.round(2500 / (sr / NF));
    for (let f = 0; f < frames; f++) {
      for (let i = 0; i < NF; i++) { re[i] = x[f * hop + i] * win[i]; im[i] = 0; }
      core.fft(re, im); let be = 0;
      for (let k = 0; k < NF / 2; k++) { const p = re[k] * re[k] + im[k] * im[k]; psd[k] += p / frames; if (k >= lo && k <= hi) be += p; }
      bandE.push(be);
    }
    let total = 0, band = 0, lg = 0, am = 0; for (let k = 2; k < NF / 2; k++) total += psd[k];
    for (let k = lo; k <= hi; k++) { band += psd[k]; lg += Math.log(psd[k] + 1e-18); am += psd[k]; }
    const nbin = hi - lo + 1, ratio = band / total, flat = Math.exp(lg / nbin) / (am / nbin);
    const m = bandE.reduce((a, b) => a + b, 0) / frames, sd = Math.sqrt(bandE.reduce((a, b) => a + (b - m) * (b - m), 0) / frames), cv = sd / m;
    const z = 14 * (ratio - 0.4) + 1.5 * (flat - 0.5) - 3 * (cv - 0.3);
    const p = U.sig(z);
    return { psd, ratio, flat, cv, p, lo, hi, NF, sr };
  };

  D.leak = function (root) {
    const { inp, out } = U.shell(root, 'Choose a recording', 'What the algorithm hears');
    const sr = 16000, N = 32768; const st = { kind: 'small', noise: 0.04, seed: 5 };
    let sig = null, res = null, actx = null, src = null;
    U.chips(inp, [{ l: 'Quiet pipe', v: 'quiet' }, { l: 'Pump hum', v: 'pump' }, { l: 'Small leak', v: 'small' }, { l: 'Large leak', v: 'large' }], st.kind, v => { st.kind = v; run(); });
    U.slider(inp, { label: 'Sensor noise', min: 0, max: 0.4, step: 0.01, value: st.noise, fmt: v => v.toFixed(2), onInput: v => { st.noise = v; run(); } });
    const row = h('div', { class: 'btns' }); inp.append(row);
    const play = U.button(row, '▶ Listen', () => {
      if (src) { try { src.stop(); } catch (e) {} src = null; play.textContent = '▶ Listen'; return; }
      actx = actx || new (window.AudioContext || window.webkitAudioContext)();
      const buf = actx.createBuffer(1, N, sr), d = buf.getChannelData(0); let mx = 0; sig.forEach(v => mx = Math.max(mx, Math.abs(v)));
      for (let i = 0; i < N; i++) d[i] = sig[i] / mx * 0.7;
      src = actx.createBufferSource(); src.buffer = buf; src.connect(actx.destination); src.onended = () => { src = null; play.textContent = '▶ Listen'; };
      src.start(); play.textContent = '■ Stop';
    });
    U.button(row, '↻ New take', () => { st.seed++; run(); }, 'ghost');
    inp.append(h('p', { class: 'note', style: 'margin:8px 0 0' }, 'Tip: put on headphones. The pump is a steady tone, a leak is a hiss, a quiet pipe has the odd click.'));

    const wc = U.canvas(out, 0.2, (c, w, hh) => {
      if (!sig) return; U.text(c, 'WAVEFORM · 2 s', 4, 11, '#6ee7ff', 9);
      const mid = hh / 2 + 6, A = hh / 2 - 12; c.strokeStyle = '#8fa2ff'; c.lineWidth = 1; c.beginPath();
      const step = N / w; for (let x = 0; x < w; x++) { let mn = 9, mx = -9; for (let i = Math.floor(x * step); i < (x + 1) * step; i++) { mn = Math.min(mn, sig[i]); mx = Math.max(mx, sig[i]); } c.moveTo(x, mid - mx * A * 1.2); c.lineTo(x, mid - mn * A * 1.2); }
      c.stroke();
    });
    const sc = U.canvas(out, 0.42, (c, w, hh) => {
      if (!res) return; const L = 8, T = 20, W = w - L - 8, H = hh - T - 22; U.text(c, 'SPECTRUM · what a leak looks like', 4, 12, '#6ee7ff', 9);
      const K = res.NF / 2, kmax = Math.floor(K * 0.5); const db = k => 10 * Math.log10(res.psd[k] + 1e-12);
      let mx = -999, mn = 999; for (let k = 2; k < kmax; k++) { mx = Math.max(mx, db(k)); mn = Math.min(mn, db(k)); } mn = Math.max(mn, mx - 70);
      const X = k => L + k / kmax * W, Y = v => T + (mx - v) / (mx - mn) * H;
      c.fillStyle = 'rgba(255,196,107,.10)'; c.fillRect(X(res.lo), T, X(res.hi) - X(res.lo), H);
      U.text(c, 'leak band 0.5–2.5 kHz', X(res.lo) + 4, T + 12, '#ffc46b', 9);
      const g = c.createLinearGradient(0, T, 0, T + H); g.addColorStop(0, 'rgba(110,231,255,.55)'); g.addColorStop(1, 'rgba(110,231,255,0)');
      c.beginPath(); c.moveTo(X(2), T + H); for (let k = 2; k < kmax; k++) c.lineTo(X(k), Y(U.clamp(db(k), mn, mx))); c.lineTo(X(kmax - 1), T + H); c.closePath(); c.fillStyle = g; c.fill();
      c.strokeStyle = '#6ee7ff'; c.lineWidth = 1.4; c.beginPath(); for (let k = 2; k < kmax; k++) { const x = X(k), y = Y(U.clamp(db(k), mn, mx)); k > 2 ? c.lineTo(x, y) : c.moveTo(x, y); } c.stroke();
      U.text(c, '0 Hz', L, hh - 6); U.text(c, '4 kHz', L + W, hh - 6, null, 10, 'right');
    });
    const box = h('div'); out.append(box);

    function run() {
      sig = core.synth(st.kind, st.noise, st.seed, sr, N); res = core.analyze(sig, sr);
      if (src) { try { src.stop(); } catch (e) {} }
      wc.redraw(); sc.redraw();
      const leak = res.p >= 0.5, conf = leak ? res.p : 1 - res.p;
      box.innerHTML = '';
      box.append(U.verdict(leak ? 'bad' : 'good', leak ? `Leak detected · ${(conf * 100).toFixed(0)}% confident` : `No leak · ${(conf * 100).toFixed(0)}% confident`,
        leak ? 'Steady broadband hiss concentrated in the leak band.' : 'Energy sits in tones or short bursts, not in a steady hiss.'),
        U.kv([['energy in leak band', (res.ratio * 100).toFixed(0) + '%'], ['hiss-ness (flatness)', res.flat.toFixed(2)], ['burstiness', res.cv.toFixed(2)]]));
    }
    run();
  };

  /* =========================================================== VOICE AGENT */
  const CALLS = [
    { id: 'leak', label: '"Famma fuite d\'eau…"', say: "Aslema, famma fuite d'eau 9oddem dari.", gloss: 'Hello, there is a water leak in front of my house.', intent: 'report_leak', slots: 'service = water · place = in front of the house', reply: "Merci. Je note une fuite d'eau devant votre domicile. Pouvez-vous me donner votre adresse ?", rg: 'Thank you. I am logging a water leak outside your home. What is your address?' },
    { id: 'bill', label: '"Nheb na3ref el facture…"', say: 'Nheb na3ref el facture mta3i.', gloss: 'I want to know my bill.', intent: 'check_bill', slots: 'service = ? (must ask)', reply: 'Bien sûr. Pour quel service : eau ou électricité ?', rg: 'Of course. For which service: water or electricity?' },
    { id: 'tech', label: '"Nheb na7jez technicien…"', say: 'Nheb na7jez technicien lel ghodwa.', gloss: 'I want to book a technician for tomorrow.', intent: 'book_technician', slots: 'date = tomorrow · slot = ? (must ask)', reply: "D'accord, pour demain. Plutôt le matin ou l'après-midi ?", rg: 'Alright, for tomorrow. Morning or afternoon?' }
  ];
  const WER = [['Whisper small', 96], ['ElevenLabs Scribe', 86], ['Deepgram (Arabic mode)', 75], ['Whisper large-v2 fine-tuned on derja', 63]];
  D.voice = function (root) {
    const { inp, out } = U.shell(root, 'The caller says', 'Inside the agent');
    const st = { call: 0, q: 'clean', running: false }, tid = [];
    U.chips(inp, CALLS.map((c, i) => ({ l: c.label, v: i })), 0, v => { st.call = v; reset(); });
    inp.append(h('div', { class: 'io-h', style: 'margin-top:6px' }, 'LINE QUALITY'));
    U.chips(inp, [{ l: 'Clean mic', v: 'clean' }, { l: 'Phone line', v: 'phone' }, { l: 'Noisy phone', v: 'noisy' }], 'clean', v => { st.q = v; wer(); reset(); });
    const say = h('div', { class: 'verdict mid', style: 'margin:6px 0 14px;font-family:var(--serif);font-style:italic;font-weight:400;font-size:20px' });
    inp.append(say);
    const go = U.button(inp, '☎ Place the call', () => play());
    const stages = ['Transport', 'Speech-to-text', 'Turn-taking', 'Understanding', 'Response', 'Text-to-speech'].map(n => ({ n, p: h('p') }));
    const pipe = h('div', { class: 'pipe' }, stages.map(s => (s.el = h('div', { class: 'stage' }, h('b', null, s.n), s.p)))); out.append(pipe);
    out.append(h('div', { class: 'io-h', style: 'margin:22px 0 10px' }, 'MY BENCHMARK · WORD ERROR RATE, LOWER IS BETTER'));
    const werBox = h('div'); out.append(werBox);
    out.append(h('p', { class: 'note', style: 'margin:6px 0 0;font-size:12px' }, 'One speaker, 21 sentences recorded by me, evaluated on Kaggle T4 GPUs. Phone and noisy numbers exist for the fine-tuned model only.'));

    function wer() {
      const fine = st.q === 'clean' ? 63 : st.q === 'phone' ? 71.5 : 85.5;
      werBox.innerHTML = '';
      WER.forEach((r, i) => {
        const v = i === 3 ? fine : r[1];
        werBox.append(h('div', { style: 'margin-bottom:8px' }, h('div', { class: 'row', style: 'margin:0' }, h('label', { style: 'margin:0 0 4px' }, h('span', null, r[0]), h('b', null, v + '%'))),
          h('div', { class: 'bar' + (i === 3 ? '' : ' red'), style: 'margin:0' }, h('i', { style: 'width:0%' }))));
      });
      requestAnimationFrame(() => requestAnimationFrame(() => werBox.querySelectorAll('.bar i').forEach((b, i) => b.style.width = (i === 3 ? fine : WER[i][1]) + '%')));
    }
    function degrade(s) {
      if (st.q === 'clean') return s; const w = s.split(' '); const p = st.q === 'phone' ? 0.22 : 0.42; let k = 7;
      return w.map((x, i) => { k = (k * 31 + i * 17) % 100; return k / 100 < p ? '▒'.repeat(Math.max(2, Math.min(5, x.length))) : x; }).join(' ');
    }
    function reset() {
      tid.forEach(clearTimeout); tid.length = 0; st.running = false; go.disabled = false; const c = CALLS[st.call];
      say.textContent = '“' + c.say + '”'; say.title = c.gloss; stages.forEach(s => { s.el.classList.remove('on'); s.p.textContent = ''; });
    }
    function type(el, s, done) { let i = 0; (function t() { el.textContent = s.slice(0, ++i); if (i < s.length) tid.push(setTimeout(t, 16)); else done && done(); })(); }
    function play() {
      reset(); st.running = true; go.disabled = true; const c = CALLS[st.call];
      const steps = [
        () => 'Call connected · 8 kHz phone audio streamed to the agent.',
        () => '“' + degrade(c.say) + '”',
        () => 'Caller stopped speaking, end of turn detected, agent may now answer.',
        () => c.intent + '  →  ' + c.slots + '\n(' + c.gloss + ')',
        () => c.reply,
        () => 'Spoken reply streamed back to the caller. (' + c.rg + ')'
      ];
      steps.forEach((f, i) => tid.push(setTimeout(() => { stages[i].el.classList.add('on'); stages[i].p.style.whiteSpace = 'pre-line'; type(stages[i].p, f(), i === steps.length - 1 ? () => { go.disabled = false; } : null); }, i * 950)));
    }
    wer(); reset();
  };

  /* ================================================================ HYDROWATCH */
  core.meter = function (scn, sev, seed) {
    const R = U.mulberry(seed), days = 30, fl = new Float32Array(days * 24);
    const prof = hr => 1.2 + 38 * Math.exp(-0.5 * Math.pow((hr - 7.5) / 1.3, 2)) + 28 * Math.exp(-0.5 * Math.pow((hr - 19.5) / 1.8, 2)) + 9 * Math.exp(-0.5 * Math.pow((hr - 13) / 2, 2));
    for (let d = 0; d < days; d++) for (let hr = 0; hr < 24; hr++) {
      let v = prof(hr) * (0.85 + 0.3 * R()) + Math.abs(U.gauss(R)) * 0.8;
      if (scn === 'leak' && d >= 12) v += 3 + sev * 10;
      if (scn === 'burst' && d === 18 && hr >= 3 && hr < 6) v += 300 + sev * 900;
      if (scn === 'stuck' && d >= 20) v = 0;
      fl[d * 24 + hr] = v;
    }
    return fl;
  };
  core.detect = function (fl) {
    const days = fl.length / 24, tot = [], nm = [];
    for (let d = 0; d < days; d++) { let s = 0, m = 1e9; for (let hr = 0; hr < 24; hr++) { s += fl[d * 24 + hr]; if (hr >= 2 && hr <= 5) m = Math.min(m, fl[d * 24 + hr]); } tot.push(s); nm.push(m); }
    const med = tot.slice().sort((a, b) => a - b)[days >> 1];
    const flag = tot.map((t, d) => t < 2 ? 'stuck' : t > med * 2.5 ? 'burst' : nm[d] > 3.2 ? 'leak' : null);
    return { tot, nm, flag, med };
  };
  D.hydrowatch = function (root) {
    const { inp, out } = U.shell(root, 'Pick a month', 'What the system reports');
    const st = { scn: 'leak', sev: 0.5, seed: 3 }; let cur = null;
    U.chips(inp, [{ l: 'Normal month', v: 'normal' }, { l: 'Slow leak', v: 'leak' }, { l: 'Pipe burst', v: 'burst' }, { l: 'Stuck meter', v: 'stuck' }], st.scn, v => { st.scn = v; run(); });
    U.slider(inp, { label: 'Severity', min: 0, max: 1, step: 0.05, value: st.sev, fmt: v => Math.round(v * 100) + '%', onInput: v => { st.sev = v; run(); } });
    U.button(inp, '↻ Another month', () => { st.seed++; run(); }, 'ghost');
    inp.append(h('p', { class: 'note', style: 'margin:18px 0 0' }, 'Pipeline in the real system: ESP32-CAM photo → YOLOv8 finds the digits → FastAPI backend → XGBoost flags anomalies. Here the camera part is the odometer, the flags are simple illustrative rules.'));
    out.append(h('div', { class: 'io-h' }, 'METER INDEX READ BY THE CAMERA (m³)'));
    const odo = h('div', { class: 'odo' }); out.append(odo);
    const cv = U.canvas(out, 0.42, (c, w, hh) => {
      if (!cur) return; const { det } = cur, L = 34, T = 18, W = w - L - 6, H = hh - T - 22, n = det.tot.length, mx = Math.max(...det.tot) * 1.1;
      U.text(c, 'DAILY CONSUMPTION (L)', 4, 11, '#6ee7ff', 9); U.grid(c, L, T, W, H, 6, 4);
      const bw = W / n * 0.7;
      det.tot.forEach((t, d) => { const x = L + d / n * W + (W / n - bw) / 2, hh2 = t / mx * H; c.fillStyle = det.flag[d] ? (det.flag[d] === 'burst' ? '#ff6b81' : det.flag[d] === 'stuck' ? '#b9a0ff' : '#ffc46b') : 'rgba(110,231,255,.65)'; c.fillRect(x, T + H - hh2, bw, hh2); });
      U.text(c, 'day 1', L, hh - 6); U.text(c, 'day 30', L + W, hh - 6, null, 10, 'right'); U.text(c, Math.round(mx / 1.1) + '', L - 4, T + 8, null, 9, 'right');
    });
    const box = h('div'); out.append(box);
    function run() {
      const fl = core.meter(st.scn, st.sev, st.seed), det = core.detect(fl); cur = { fl, det };
      let cum = 0, stuckAt = -1; det.tot.forEach((t, d) => { if (det.flag[d] === 'stuck' && stuckAt < 0) stuckAt = d; cum += t; });
      const idx = 4721.382 + cum / 1000, s = idx.toFixed(3).padStart(9, '0'); odo.innerHTML = '';
      s.replace('.', '').split('').forEach((ch, i) => odo.append(h('span', { class: i >= 5 ? 'r' : '' }, ch)));
      odo.append(h('em', null, ' m³'));
      cv.redraw(); box.innerHTML = '';
      const groups = []; det.flag.forEach((f, d) => { if (!f) return; const g = groups[groups.length - 1]; if (g && g.f === f && g.e === d - 1) g.e = d; else groups.push({ f, s: d, e: d }); });
      if (!groups.length) box.append(U.verdict('good', 'All clear · no anomaly this month', 'Night flow stays near zero and daily totals are steady.'));
      groups.forEach(g => {
        const days = g.s === g.e ? 'Day ' + (g.s + 1) : `Days ${g.s + 1}–${g.e + 1}`;
        const t = g.f === 'leak' ? ['mid', 'Possible leak', `Night flow stays at ${det.nm[g.s].toFixed(1)} L/h while the house sleeps.`]
          : g.f === 'burst' ? ['bad', 'Burst or large consumption spike', `${Math.round(det.tot[g.s])} L in one day, about ${(det.tot[g.s] / det.med).toFixed(1)}× the normal.`]
            : ['mid', 'Stuck or unreadable meter', 'Zero flow for a whole day, the index is not moving.'];
        box.append(U.verdict(t[0], `${days} · ${t[1]}`, t[2]));
      });
    }
    run();
  };
})();
