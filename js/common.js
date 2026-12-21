/* Shared behaviour: background, planets canvas, smooth scroll, reveal, page transitions. */
(function () {
  const $ = (s, r) => (r || document).querySelector(s);
  const $$ = (s, r) => Array.from((r || document).querySelectorAll(s));
  const reduce = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;
  const coarse = window.matchMedia && matchMedia('(pointer: coarse)').matches;

  // one shared frame loop: scroll -> layout-free parallax -> background -> planets (keeps everything in sync)
  const Tick = window.Tick = (function () {
    const fns = []; let last = 0, on = false;
    function loop(now) {
      requestAnimationFrame(loop);
      const dt = Math.min(0.05, (now - last) / 1000); last = now;
      for (let i = 0; i < fns.length; i++) fns[i].f(now, dt);
    }
    return {
      y: scrollY, dy: 0, w: innerWidth, h: innerHeight,
      add(f, order) {
        fns.push({ f, o: order || 0 }); fns.sort((a, b) => a.o - b.o);
        if (!on) { on = true; requestAnimationFrame(t => { last = t; loop(t); }); }
      }
    };
  })();

  // layers
  if ($('#stars') && window.Space) Space.init($('#stars'));
  if ($('#gl') && window.Planets) Planets.init($('#gl'));
  const flash = document.createElement('div'); flash.className = 'flash'; document.body.append(flash);

  // cursor glow
  if (!coarse) {
    const g = document.createElement('div'); g.className = 'glow'; document.body.append(g);
    let gx = innerWidth / 2, gy = innerHeight / 2, tx = gx, ty = gy;
    addEventListener('pointermove', e => { tx = e.clientX; ty = e.clientY; }, { passive: true });
    Tick.add((n, dt) => { const k = 1 - Math.exp(-dt * 5); gx += (tx - gx) * k; gy += (ty - gy) * k; g.style.transform = `translate3d(${gx}px,${gy}px,0)`; }, 5);
  }

  // inertial wheel scrolling, driven by the same frame loop as everything that moves with the page.
  // Touch, keyboard and scrollbar stay native; if anything else moves the page we simply follow it.
  const smooth = !reduce && !coarse;
  let target = scrollY, cur = scrollY, lastSet = scrollY, prevY = scrollY;
  const maxY = () => document.documentElement.scrollHeight - innerHeight;
  if (smooth) {
    addEventListener('wheel', e => {
      if (e.ctrlKey || e.defaultPrevented) return;
      let el = e.target; while (el && el !== document.body) { if (el.dataset && el.dataset.nativeScroll != null) return; el = el.parentElement; }
      e.preventDefault();
      const dy = e.deltaMode === 1 ? e.deltaY * 34 : e.deltaMode === 2 ? e.deltaY * innerHeight : e.deltaY;
      target = Math.max(0, Math.min(maxY(), target + dy));
    }, { passive: false });
  }
  Tick.add((now, dt) => {
    const real = window.scrollY;
    if (Math.abs(real - lastSet) > 1.5) { target = cur = real; }      // moved by touch, keyboard, scrollbar or an anchor
    if (smooth && Math.abs(target - cur) > 0.05) {
      cur += (target - cur) * (1 - Math.exp(-dt * 9)); if (Math.abs(target - cur) < 0.1) cur = target;
      window.scrollTo(0, cur); lastSet = cur;
    } else { lastSet = real; cur = target = real; }
    Tick.y = smooth ? cur : real; Tick.dy = Tick.y - prevY; prevY = Tick.y;
    Tick.w = innerWidth; Tick.h = innerHeight;
  }, 0);

  // reveal
  const io = new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting) { e.target.classList.add('in'); io.unobserve(e.target); } }), { threshold: .14, rootMargin: '0px 0px -6% 0px' });
  window.observeReveal = (root) => $$('.rv,.slot', root).forEach(el => io.observe(el));
  observeReveal();

  // scroll-lit quotes (geometry is cached, so no layout reads while scrolling)
  let quotes = [];
  function measureQuotes() { quotes.forEach(q => { const r = q.el.getBoundingClientRect(); q.top = r.top + scrollY; q.h = r.height; }); }
  function lightQuotes() {
    const y = Tick.y, H = innerHeight;
    for (const q of quotes) {
      const top = q.top - y; if (top + q.h < 0 || top > H) continue;
      const p = Math.max(0, Math.min(1, (H * 0.8 - top) / (q.h * 0.8)));
      const n = Math.floor(p * q.words.length * 1.12);
      if (n === q.n) continue; q.n = n;
      q.words.forEach((s, i) => s.classList.toggle('lit', i < n));
      q.el.classList.toggle('done', n >= q.words.length);
    }
  }
  window.initQuotes = function () {
    quotes = $$('.quote').map(el => {
      const p = $('p', el);
      if (p && !p.dataset.split) { p.dataset.split = 1; p.innerHTML = p.textContent.trim().split(/\s+/).map(w => `<span>${w}</span>`).join(' '); }
      return { el, words: $$('p span', el), n: -1, top: 0, h: 1 };
    });
    measureQuotes(); lightQuotes();
  };
  Tick.add(lightQuotes, 20);
  addEventListener('resize', measureQuotes);
  addEventListener('load', measureQuotes);
  if (window.ResizeObserver) new ResizeObserver(measureQuotes).observe(document.body);
  initQuotes();

  // nav
  const page = (document.body.dataset.page || '');
  $$('.navlinks a').forEach(a => { if (a.dataset.nav === page) a.classList.add('on'); });
  const burger = $('.burger'), links = $('.navlinks');
  if (burger) burger.addEventListener('click', () => links.classList.toggle('open'));

  // transitions
  const Site = window.Site = {};
  Site.warpTo = function (url, slot) {
    if (reduce || !slot) { location.href = url; return; }
    document.body.classList.add('warping'); Space.warp(true);
    const r = slot.getBoundingClientRect(), D = r.width;
    const dx = innerWidth / 2 - (r.left + D / 2), dy = innerHeight / 2 - (r.top + D / 2);
    const k = Math.max(innerWidth, innerHeight) * 1.55 / D;
    slot.style.transition = 'transform .62s cubic-bezier(.5,0,.85,.4)';
    slot.style.transform = `translate(${dx}px,${dy}px) scale(${k})`;
    Site.prefetch(url);
    setTimeout(() => flash.classList.add('on'), 380);
    setTimeout(() => { try { sessionStorage.setItem('warp', '1'); } catch (e) {} location.href = url; }, 640);
  };
  // warm the cache for the page (and its demo scripts) as soon as a visitor points at a planet
  const warmed = {};
  Site.prefetch = function (url) {
    if (warmed[url]) return; warmed[url] = 1;
    const add = u => { const l = document.createElement('link'); l.rel = 'prefetch'; l.href = u; l.as = u.endsWith('.js') ? 'script' : 'document'; document.head.append(l); };
    add(url);
    if (/project\.html/.test(url) && !warmed.scripts) { warmed.scripts = 1; ['js/demos.js', 'js/demos-1.js', 'js/demos-2.js', 'js/demos-3.js', 'js/demos-4.js', 'js/project.js'].forEach(add); }
  };
  document.addEventListener('pointerover', e => { const a = e.target.closest && e.target.closest('a[data-warp],a[href*="project.html"]'); if (a) Site.prefetch(a.getAttribute('href')); }, { passive: true });
  document.addEventListener('touchstart', e => { const a = e.target.closest && e.target.closest('a[data-warp],a[href*="project.html"]'); if (a) Site.prefetch(a.getAttribute('href')); }, { passive: true });
  Site.arrive = function (slot) {
    let w = null; try { w = sessionStorage.getItem('warp'); sessionStorage.removeItem('warp'); } catch (e) {}
    if (!w || reduce) return;
    flash.classList.add('arrive'); Space.warp(true, true); setTimeout(() => Space.warp(false), 150);
    if (!slot) return;
    const r = slot.getBoundingClientRect(), D = r.width;
    const dx = innerWidth / 2 - (r.left + D / 2), dy = innerHeight / 2 - (r.top + D / 2);
    const k = Math.max(innerWidth, innerHeight) * 1.55 / D;
    slot.style.transition = 'none'; slot.style.transform = `translate(${dx}px,${dy}px) scale(${k})`;
    slot.getBoundingClientRect();
    requestAnimationFrame(() => { slot.style.transition = 'transform 1.05s cubic-bezier(.16,1,.3,1)'; slot.style.transform = 'none'; });
  };
  document.addEventListener('click', e => {
    const a = e.target.closest && e.target.closest('a[href]');
    if (!a || e.metaKey || e.ctrlKey || e.shiftKey || a.target || a.hasAttribute('download')) return;
    const u = new URL(a.href, location.href);
    if (u.origin !== location.origin || (u.pathname === location.pathname && u.hash)) return;
    if (a.dataset.warp != null) return;               // handled by the planet code
    e.preventDefault(); document.body.classList.add('leaving');
    setTimeout(() => { location.href = a.href; }, 300);
  });
  addEventListener('pageshow', e => { if (e.persisted) { document.body.classList.remove('warping', 'leaving'); flash.className = 'flash'; } });
})();
