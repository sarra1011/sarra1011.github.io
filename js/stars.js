/* The sky: a procedural WebGL nebula whose palette shifts as you travel, a distant galaxy layer,
   and a 3D starfield with colour temperatures, diffraction spikes, scroll parallax, dust, comets and warp. */
(function () {
  const Space = {};
  const reduce = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;
  const coarse = window.matchMedia && matchMedia('(pointer: coarse)').matches;

  /* ---------------------------------------------------------------- nebula (WebGL) */
  const NEB_VS = 'attribute vec2 aPos;varying vec2 vUv;void main(){vUv=aPos;gl_Position=vec4(aPos,0.,1.);}';
  const NEB_FS = `
#ifdef GL_FRAGMENT_PRECISION_HIGH
precision highp float;
#else
precision mediump float;
#endif
varying vec2 vUv;
uniform vec2 uRes; uniform vec2 uMouse; uniform float uTime, uY, uP;
float hash(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
float noise(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
  return mix(mix(hash(i),hash(i+vec2(1.,0.)),f.x),mix(hash(i+vec2(0.,1.)),hash(i+vec2(1.,1.)),f.x),f.y);}
float fbm(vec2 p){float s=0.,a=.5;mat2 m=mat2(1.6,1.2,-1.2,1.6);for(int i=0;i<5;i++){s+=a*noise(p);p=m*p;a*=.5;}return s;}
void scene(float k,out vec3 A,out vec3 B,out vec3 C){
  vec3 a0=vec3(.10,.06,.32),b0=vec3(.36,.18,.80),c0=vec3(.25,.60,1.00);      // violet and electric blue
  vec3 a1=vec3(.02,.13,.22),b1=vec3(.04,.46,.56),c1=vec3(.35,.98,.82);       // deep teal and aqua
  vec3 a2=vec3(.28,.04,.17),b2=vec3(.82,.18,.42),c2=vec3(1.00,.62,.30);      // magenta and ember
  vec3 a3=vec3(.03,.07,.30),b3=vec3(.14,.30,.82),c3=vec3(.60,.82,1.00);      // cobalt and ice
  float w0=smoothstep(1.,0.,abs(k)),w1=smoothstep(1.,0.,abs(k-1.)),w2=smoothstep(1.,0.,abs(k-2.)),w3=smoothstep(1.,0.,abs(k-3.));
  float s=w0+w1+w2+w3;
  A=(a0*w0+a1*w1+a2*w2+a3*w3)/s;B=(b0*w0+b1*w1+b2*w2+b3*w3)/s;C=(c0*w0+c1*w1+c2*w2+c3*w3)/s;
}
void main(){
  vec2 uv=vUv*.5+.5;
  vec2 p=(uv-.5)*vec2(uRes.x/uRes.y,1.)*2.3;
  p+=vec2(uMouse.x*.10,-uMouse.y*.06)+vec2(0.,uY*.00042);
  float t=uTime*.016;
  vec2 q=vec2(fbm(p+t),fbm(p+vec2(5.2,1.3)-t*.8));
  vec2 r=vec2(fbm(p+3.4*q+vec2(1.7,9.2)+t*.6),fbm(p+3.4*q+vec2(8.3,2.8)-t*.5));
  float f=fbm(p+3.1*r);
  vec3 A,B,C; scene(uP*3.,A,B,C);
  vec3 col=mix(A,B,smoothstep(.12,.85,f));
  col=mix(col,C,smoothstep(.55,1.05,length(r))*.55);
  float dens=smoothstep(.2,.95,f*f*2.3+q.x*.32);
  col*=dens;
  float fil=1.-abs(2.*fbm(p*1.35+r*2.2+3.3)-1.);                 // thin bright gas filaments
  col+=C*pow(fil,7.)*.34*dens;
  float dust=fbm(p*1.8+9.1+r*1.3);                                // dark dust lanes
  col*=1.-smoothstep(.46,.7,dust)*.7;
  col+=C*pow(smoothstep(.62,1.,fbm(p*2.2+q*2.+4.4)),3.)*.3;       // glowing knots
  float vig=smoothstep(1.45,.2,length(uv-.5)*1.6);
  col*=(.5*vig+.1);
  col+=(hash(gl_FragCoord.xy+uTime)-.5)/200.;                     // dither: no banding in the dark
  gl_FragColor=vec4(col,1.);
}`;

  function initNebula(cv) {
    const gl = cv.getContext('webgl', { antialias: false, alpha: false, powerPreference: 'low-power' });
    if (!gl) return null;
    const pext = gl.getExtension('KHR_parallel_shader_compile');
    const sh = (t, src) => { const s = gl.createShader(t); gl.shaderSource(s, src); gl.compileShader(s); return s; };
    const vs = sh(gl.VERTEX_SHADER, NEB_VS), fs = sh(gl.FRAGMENT_SHADER, NEB_FS);
    const pr = gl.createProgram(); gl.attachShader(pr, vs); gl.attachShader(pr, fs); gl.linkProgram(pr);
    if (!pext && !gl.getProgramParameter(pr, gl.LINK_STATUS)) return null;
    const u = {}; let ready = false;
    function finish() {                                                // runs once the driver is done compiling (in the background when it can)
      if (!gl.getProgramParameter(pr, gl.LINK_STATUS)) { document.documentElement.classList.remove('neb-on'); cv.remove(); ready = null; return; }
      gl.useProgram(pr);
      ['uRes', 'uMouse', 'uTime', 'uY', 'uP'].forEach(n => u[n] = gl.getUniformLocation(pr, n));
      const b = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, b);
      gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
      const loc = gl.getAttribLocation(pr, 'aPos'); gl.enableVertexAttribArray(loc); gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);
      ready = true;
    }
    if (!pext) finish();
    const SC = coarse ? 0.26 : 0.38;                                   // the nebula is soft: a low resolution is invisible
    let maxY = 1, frameNo = 0, sm = 0, mx = 0, my = 0, smx = 0, smy = 0;
    function resize() {
      cv.width = Math.max(2, Math.round(innerWidth * SC)); cv.height = Math.max(2, Math.round(innerHeight * SC));
      cv.style.width = '100%'; cv.style.height = '100%'; gl.viewport(0, 0, cv.width, cv.height);
      maxY = Math.max(1, document.documentElement.scrollHeight - innerHeight);
    }
    addEventListener('resize', resize); addEventListener('load', resize);
    if (window.ResizeObserver) new ResizeObserver(() => { maxY = Math.max(1, document.documentElement.scrollHeight - innerHeight); }).observe(document.body);
    addEventListener('pointermove', e => { mx = e.clientX / innerWidth * 2 - 1; my = e.clientY / innerHeight * 2 - 1; }, { passive: true });
    resize();
    return function draw(now, dt) {
      if (!ready) { if (ready === null) return; if (gl.getProgramParameter(pr, 0x91B1)) finish(); if (!ready) return; }
      if ((frameNo++ & 1) && !reduce) return;                          // 30 fps is plenty for slow gas
      const y = (window.Tick ? Tick.y : scrollY);
      sm += ((y / maxY) - sm) * Math.min(1, dt * 2 * 2);
      smx += (mx - smx) * 0.06; smy += (my - smy) * 0.06;
      gl.uniform2f(u.uRes, cv.width, cv.height); gl.uniform2f(u.uMouse, smx, smy);
      gl.uniform1f(u.uTime, reduce ? 0 : now / 1000); gl.uniform1f(u.uY, y); gl.uniform1f(u.uP, Math.max(0, Math.min(1, sm)));
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    };
  }

  /* ---------------------------------------------------------------- stars (2D canvas, sprite based) */
  const TEMPS = [[155, 176, 255], [185, 208, 255], [235, 240, 255], [255, 244, 232], [255, 226, 192], [255, 196, 150], [255, 170, 120]];
  function glowSprite(c, size, core) {
    const s = document.createElement('canvas'); s.width = s.height = size;
    const g = s.getContext('2d'), h = size / 2, gr = g.createRadialGradient(h, h, 0, h, h, h);
    gr.addColorStop(0, `rgba(255,255,255,${core})`); gr.addColorStop(0.12, `rgba(${c[0]},${c[1]},${c[2]},.85)`);
    gr.addColorStop(0.4, `rgba(${c[0]},${c[1]},${c[2]},.16)`); gr.addColorStop(1, `rgba(${c[0]},${c[1]},${c[2]},0)`);
    g.fillStyle = gr; g.fillRect(0, 0, size, size); return s;
  }
  function spikeSprite(c) {
    const S = 128, s = document.createElement('canvas'); s.width = s.height = S; const g = s.getContext('2d'), h = S / 2;
    for (const [dx, dy] of [[1, 0], [0, 1]]) {
      const gr = g.createLinearGradient(h - dx * h, h - dy * h, h + dx * h, h + dy * h);
      gr.addColorStop(0, 'rgba(0,0,0,0)'); gr.addColorStop(0.5, `rgba(${c[0]},${c[1]},${c[2]},.55)`); gr.addColorStop(1, 'rgba(0,0,0,0)');
      g.fillStyle = gr; g.fillRect(dx ? 0 : h - 0.6, dy ? 0 : h - 0.6, dx ? S : 1.2, dy ? S : 1.2);
    }
    return s;
  }

  Space.init = function (cv) {
    const ctx = cv.getContext('2d');
    // nebula layer sits under the star canvas
    let nebDraw = null;
    if (!/[?&]nonebula\b/.test(location.search)) {
      const nc = document.createElement('canvas'); nc.id = 'neb'; cv.parentNode.insertBefore(nc, cv);
      nebDraw = initNebula(nc);
      if (nebDraw) document.documentElement.classList.add('neb-on'); else nc.remove();
    }
    const sprites = TEMPS.map(c => glowSprite(c, 48, 1)), spikes = TEMPS.map(spikeSprite);
    const dustSprite = glowSprite([150, 170, 255], 96, 0.0);
    let W, H, D, F, stars = [], dust = [], meteors = [], comets = [];
    const deep = document.createElement('canvas');                       // galaxy band + far galaxies, drawn once
    let boost = 0, warp = 0, warpTarget = 0, mx = 0, my = 0, sx = 0, sy = 0, nextMeteor = 2500, nextComet = 9000;
    const BASE = reduce ? 0.000006 : 0.000026;
    const gauss = () => (Math.random() + Math.random() + Math.random() + Math.random() - 2) / 0.8;

    function spawn(s, far) {
      s.x = (Math.random() * 2 - 1) * (W / (2 * F)) * 1.1;
      s.y = (Math.random() * 2 - 1) * (H / (2 * F)) * 1.1;
      s.z = far ? 1 : Math.random() * 0.96 + 0.04;
      const r = Math.random();
      s.t = r < 0.08 ? (Math.random() * 2) | 0 : r < 0.7 ? 2 + ((Math.random() * 3) | 0) : 4 + ((Math.random() * 3) | 0);
      s.tw = Math.random() * 6.28; s.ts = 0.5 + Math.random() * 2.4;
      s.size = Math.pow(Math.random(), 2.2) * 1.6 + 0.35;            // many faint stars, a few bright ones
      s.big = Math.random() < 0.035;
      return s;
    }

    function makeDeep() {
      deep.width = W; deep.height = H;
      const b = deep.getContext('2d'); b.clearRect(0, 0, W, H);
      b.save(); b.translate(W * 0.5, H * 0.5); b.rotate(-0.42);
      const len = Math.hypot(W, H);
      for (let i = 0; i < 420; i++) {                                  // soft dust clouds of the Milky Way
        const x = (Math.random() - 0.5) * len, y = gauss() * H * 0.1, r = H * (0.06 + Math.random() * 0.18);
        const g = b.createRadialGradient(x, y, 0, x, y, r);
        const hue = [[130, 110, 255], [90, 160, 255], [255, 130, 200], [110, 225, 255], [255, 190, 140]][(Math.random() * 5) | 0];
        g.addColorStop(0, `rgba(${hue[0]},${hue[1]},${hue[2]},${0.014 + Math.random() * 0.026})`); g.addColorStop(1, 'rgba(0,0,0,0)');
        b.fillStyle = g; b.fillRect(x - r, y - r, r * 2, r * 2);
      }
      for (let i = 0; i < 5200; i++) {                                 // star dust
        const x = (Math.random() - 0.5) * len, y = gauss() * H * 0.08;
        b.fillStyle = `rgba(${190 + Math.random() * 65 | 0},${200 + Math.random() * 55 | 0},255,${Math.random() * 0.55})`;
        b.fillRect(x, y, Math.random() * 1.2 * D, Math.random() * 1.2 * D);
      }
      b.restore();
      for (let i = 0; i < 6; i++) {                                    // a few far-away galaxies
        const x = Math.random() * W, y = Math.random() * H, a = Math.random() * Math.PI, rx = 10 + Math.random() * 26, ry = rx * (0.25 + Math.random() * 0.4);
        b.save(); b.translate(x, y); b.rotate(a); b.scale(1, ry / rx);
        const g = b.createRadialGradient(0, 0, 0, 0, 0, rx);
        g.addColorStop(0, 'rgba(255,240,220,.55)'); g.addColorStop(0.18, 'rgba(190,200,255,.18)'); g.addColorStop(1, 'rgba(120,140,255,0)');
        b.fillStyle = g; b.beginPath(); b.arc(0, 0, rx, 0, 6.2832); b.fill(); b.restore();
      }
    }

    function resize() {
      D = Math.min(window.devicePixelRatio || 1, 1.75);
      W = innerWidth; H = innerHeight;
      cv.width = W * D | 0; cv.height = H * D | 0; cv.style.width = W + 'px'; cv.style.height = H + 'px';
      F = Math.max(W, H) * 0.5;
      const N = Math.min(1300, Math.floor(W * H / 1900));
      stars = []; for (let i = 0; i < N; i++) stars.push(spawn({}, false));
      dust = []; for (let i = 0; i < (coarse ? 14 : 30); i++) dust.push({ x: Math.random() * W, y: Math.random() * H, z: 0.3 + Math.random() * 0.7, r: 26 + Math.random() * 70, a: 0.03 + Math.random() * 0.05 });
      makeDeep();
    }
    addEventListener('resize', resize, { passive: true });
    addEventListener('pointermove', e => { mx = e.clientX / innerWidth * 2 - 1; my = e.clientY / innerHeight * 2 - 1; }, { passive: true });
    resize();

    Space.kick = (v) => { boost = Math.min(0.0018, boost + Math.abs(v) * 0.0000011); };
    Space.warp = (on, instant) => { warpTarget = on ? 1 : 0; if (instant) warp = on ? 1 : 0; };

    function frame(nowMs, dtSec) {
      const dt = Math.min(48, dtSec * 1000), now = nowMs;
      if (nebDraw) nebDraw(now, dtSec);
      const y = window.Tick ? Tick.y : scrollY;
      Space.kick(window.Tick ? Tick.dy : 0);
      boost *= Math.pow(0.9, dt / 16.7);
      warp += (warpTarget - warp) * Math.min(1, dt / (warpTarget > warp ? 380 : 650));
      const k = 1 - Math.exp(-dt / 220); sx += (mx - sx) * k; sy += (my - sy) * k;
      const v = BASE + boost + warp * 0.0105;
      ctx.setTransform(D, 0, 0, D, 0, 0);
      ctx.clearRect(0, 0, W, H);
      // galaxy band + far galaxies: slow vertical parallax with the page, drifting against the mouse
      const by = -((y * 0.05) % H);
      ctx.globalAlpha = 0.9; ctx.drawImage(deep, -sx * 16, by - sy * 11, W, H); ctx.drawImage(deep, -sx * 16, by + H - sy * 11 - 1, W, H); ctx.globalAlpha = 1;

      const camX = sx * 0.05, camY = sy * 0.05, t = now / 1000;
      const streak = v * dt * 5 + v * 90 * warp;
      const span = H + 160;
      for (let i = 0; i < stars.length; i++) {
        const s = stars[i];
        s.z -= v * dt;
        let px = W / 2 + (s.x - camX) * F / s.z, py = H / 2 + (s.y - camY) * F / s.z;
        py -= y * (1 - s.z) * 0.32;                                    // nearer stars slide faster: real depth when scrolling
        py = ((py + 80) % span + span) % span - 80;
        if (s.z < 0.02 || px < -60 || px > W + 60) { spawn(s, true); continue; }
        const near = 1 - s.z;
        const a = Math.min(1, near * 3.2) * (0.5 + 0.5 * Math.sin(t * s.ts + s.tw));
        if (streak > 0.004) {
          const z2 = Math.min(1.4, s.z + streak), c = TEMPS[s.t];
          const qx = W / 2 + (s.x - camX) * F / z2, qy = py + (H / 2 + (s.y - camY) * F / z2) - (H / 2 + (s.y - camY) * F / s.z);
          ctx.strokeStyle = `rgba(${c[0]},${c[1]},${c[2]},${Math.min(1, a + warp * 0.4)})`;
          ctx.lineWidth = 0.5 + near * 1.8; ctx.beginPath(); ctx.moveTo(qx, qy); ctx.lineTo(px, py); ctx.stroke();
        } else {
          const r = s.size * (0.5 + near * 2.4);
          ctx.globalAlpha = a * (0.5 + s.size * 0.4);
          ctx.drawImage(sprites[s.t], px - r * 2, py - r * 2, r * 4, r * 4);
          if (s.big && near > 0.6) { const sp = r * 14; ctx.globalAlpha = a * 0.7; ctx.drawImage(spikes[s.t], px - sp / 2, py - sp / 2, sp, sp); }
        }
      }
      ctx.globalAlpha = 1;
      // foreground dust: big soft out-of-focus motes that move fastest with the page
      for (const d of dust) {
        const dx = d.x + Math.sin(t * 0.07 * d.z + d.r) * 12 - sx * 40 * d.z;
        const dy = (((d.y - y * 0.5 * d.z + t * -3 * d.z) % (H + 200)) + H + 200) % (H + 200) - 100;
        ctx.globalAlpha = d.a; ctx.drawImage(dustSprite, dx - d.r, dy - d.r, d.r * 2, d.r * 2);
      }
      ctx.globalAlpha = 1;
      // shooting stars + the odd comet
      nextMeteor -= dt; nextComet -= dt;
      if (!reduce) {
        if (nextMeteor < 0) { nextMeteor = 3500 + Math.random() * 6000; meteors.push({ x: W * (0.3 + Math.random() * 0.7), y: -20, vx: -(0.5 + Math.random() * 0.6), vy: 0.35 + Math.random() * 0.3, life: 1, len: 160, w: 1.6, c: '255,255,255' }); }
        if (nextComet < 0) { nextComet = 26000 + Math.random() * 20000; meteors.push({ x: W * (0.6 + Math.random() * 0.4), y: H * Math.random() * 0.4, vx: -0.09, vy: 0.035, life: 1, len: 420, w: 2.4, c: '140,225,255', slow: 1 }); }
      }
      for (let i = meteors.length - 1; i >= 0; i--) {
        const m = meteors[i]; m.x += m.vx * dt * 1.1; m.y += m.vy * dt * 1.1; m.life -= dt / (m.slow ? 9000 : 1300);
        if (m.life <= 0) { meteors.splice(i, 1); continue; }
        const tx = m.x - m.vx * m.len, ty = m.y - m.vy * m.len, al = Math.min(1, m.life * 3);
        const g = ctx.createLinearGradient(m.x, m.y, tx, ty);
        g.addColorStop(0, `rgba(${m.c},${al})`); g.addColorStop(1, `rgba(${m.c},0)`);
        ctx.strokeStyle = g; ctx.lineWidth = m.w; ctx.lineCap = 'round'; ctx.beginPath(); ctx.moveTo(m.x, m.y); ctx.lineTo(tx, ty); ctx.stroke();
        if (m.slow) { ctx.globalAlpha = al; ctx.drawImage(sprites[0], m.x - 14, m.y - 14, 28, 28); ctx.globalAlpha = 1; }
      }
    }
    if (window.Tick) Tick.add(frame, 30);
    else { let l = performance.now(); (function loop(n) { requestAnimationFrame(loop); frame(n, Math.min(0.05, (n - l) / 1000)); l = n; })(l); }
  };

  window.Space = Space;
})();
