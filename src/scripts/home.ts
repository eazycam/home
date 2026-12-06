// Home page behaviour. Every part checks its elements exist, so the module is safe to load on any page.
const $ = <T extends Element = HTMLElement>(s: string, r: ParentNode = document) => r.querySelector<T>(s);
const $$ = <T extends Element = HTMLElement>(s: string, r: ParentNode = document) => [...r.querySelectorAll<T>(s)];
const clamp = (v: number, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const ease = (t: number) => 1 - Math.pow(1 - t, 3);

/* ---------- Live numbers ----------
   Installs, and owner-set rating / active users / countries: /stats.json (refreshed daily by scripts/update-stats.mjs).
   Anything missing there comes from the site's Firestore (stats/counters). Nothing is hardcoded; on failure the band stays hidden. */
const FIRESTORE = 'https://firestore.googleapis.com/v1/projects/eazycam-website/databases/(default)/documents/stats/counters?key=AIzaSyCRa0GnneOm4GenSiC-nc0XgAcVX8bS6H8';
type FsValue = { integerValue?: string; doubleValue?: number };
const fsVal = (v?: FsValue) => (v?.integerValue != null ? +v.integerValue : v?.doubleValue ?? null);
const getJSON = (u: string) => fetch(u, { cache: 'no-store' }).then(r => (r.ok ? r.json() : null)).catch(() => null);
const fmt = (n: number, dec: number) => n.toLocaleString('en-IN', { minimumFractionDigits: dec, maximumFractionDigits: dec });

function countUp(el: HTMLElement) {
  const to = +el.dataset.to!, dec = +(el.dataset.dec || 0), suffix = el.dataset.suffix || '', t0 = performance.now();
  const step = (t: number) => { const k = ease(clamp((t - t0) / 1400)); el.textContent = fmt(to * k, dec) + (k < 1 ? '' : suffix); if (k < 1) requestAnimationFrame(step); };
  requestAnimationFrame(step);
}

async function initNumbers() {
  const row = $('#numbers');
  if (!row) return;
  const [inst, fs] = await Promise.all([getJSON('/stats.json'), getJSON(FIRESTORE)]);
  const f = fs?.fields || {}, rt = f.ratings?.mapValue?.fields || {};
  const S = { downloads: inst?.total, android: inst?.android, windows: inst?.windows, active: inst?.activeUsers ?? fsVal(f.activeUsers), countries: inst?.countries ?? fsVal(f.countries), rating: inst?.rating ?? fsVal(rt.average), ratings: inst?.rating ? null : fsVal(rt.total) };
  const cells = [
    S.downloads && [S.downloads, 0, 'installs', `${fmt(S.android, 0)} on Google Play · ${fmt(S.windows, 0)} on Windows`],
    S.active && [S.active, 0, 'monthly active users', 'on Android and Windows'],
    S.countries && [S.countries, 0, 'countries', 'and counting'],
    S.rating && [S.rating, 1, 'average rating', S.ratings ? `from ${S.ratings} reviews` : 'from Eazycam users'],
  ].filter(Boolean) as [number | string, number, string, string][];
  if (!cells.length) return;
  $('.num-grid', row)!.innerHTML = cells.map(([v, d, l, sub]) => {
    const [, n, sfx = ''] = String(v).match(/^([\d.]+)(.*)$/) || [, String(v)];   // values may be strings like "500+"
    return `<div><b class="num" data-to="${n}" data-dec="${d}" data-suffix="${sfx}">0</b><span>${l}</span><small>${sub}</small></div>`;
  }).join('');
  row.hidden = false;
  const io = new IntersectionObserver(es => { if (es.some(e => e.isIntersecting)) { $$('[data-to]', row).forEach(countUp); io.disconnect(); } }, { threshold: 0.4 });
  io.observe(row);
  if (S.downloads) { const live = $('[data-stat-line]'); if (live) { live.innerHTML = `<span class="pulse"></span><span><b class="num">${fmt(S.downloads, 0)}</b> installs across Android and Windows</span>`; live.hidden = false; } }
}

/* ---------- Problem section: drag to compare ----------
   Mouse/pen: drag anywhere. Touch: the first few pixels decide; mostly sideways drags the divider, mostly vertical
   is left to the browser so the page scrolls (touch-action: pan-y). A tap jumps the divider; arrow keys work when focused. */
function initCompare() {
  const cmp = $('#compare');
  if (!cmp) return;
  let x = 50, active = false;
  let start: { x: number; y: number; mode: 'drag' | 'scroll' | null } | null = null;
  const set = (v: number) => { x = clamp(v, 2, 98); cmp.style.setProperty('--x', `${x}%`); cmp.setAttribute('aria-valuenow', String(Math.round(x))); };
  const at = (e: { clientX: number }) => { const r = cmp.getBoundingClientRect(); return ((e.clientX - r.left) / r.width) * 100; };

  cmp.addEventListener('pointerdown', e => { if (e.pointerType === 'touch') return; active = true; cmp.setPointerCapture(e.pointerId); cmp.classList.add('dragging'); set(at(e)); });
  cmp.addEventListener('pointermove', e => { if (active && e.pointerType !== 'touch') set(at(e)); });
  ['pointerup', 'pointercancel'].forEach(t => cmp.addEventListener(t, e => { if ((e as PointerEvent).pointerType !== 'touch') { active = false; cmp.classList.remove('dragging'); } }));

  cmp.addEventListener('touchstart', e => { const t = e.touches[0]; start = { x: t.clientX, y: t.clientY, mode: null }; }, { passive: true });
  cmp.addEventListener('touchmove', e => {
    if (!start) return;
    const t = e.touches[0];
    if (!start.mode) {
      const dx = Math.abs(t.clientX - start.x), dy = Math.abs(t.clientY - start.y);
      if (dx < 6 && dy < 6) return;
      start.mode = dx > dy ? 'drag' : 'scroll';
      if (start.mode === 'drag') cmp.classList.add('dragging');
    }
    if (start.mode === 'drag') { e.preventDefault(); set(at(t)); }
  }, { passive: false });
  cmp.addEventListener('touchend', e => { if (start && !start.mode) set(at(e.changedTouches[0])); start = null; cmp.classList.remove('dragging'); });
  cmp.addEventListener('keydown', e => { const d = ({ ArrowLeft: -5, ArrowRight: 5, Home: -100, End: 100 } as Record<string, number>)[e.key]; if (d != null) { e.preventDefault(); set(x + d); } });

  // A gentle nudge the first time it scrolls into view, so people see it moves.
  const io = new IntersectionObserver(([en]) => {
    if (!en.isIntersecting) return;
    io.disconnect();
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const t0 = performance.now();
    const wob = (t: number) => { const k = clamp((t - t0) / 1600); if (start || active) return; set(50 + Math.sin(k * Math.PI * 2) * 12 * (1 - k)); if (k < 1) requestAnimationFrame(wob); };
    requestAnimationFrame(wob);
  }, { threshold: 0.6 });
  io.observe(cmp);
}

/* ---------- Scroll-linked motion: hero tilt and the pinned setup steps ---------- */
function frame() {
  const stage = $('#stage');
  if (stage) {
    const p = ease(clamp(scrollY / 420));
    stage.style.setProperty('--rx', `${12 * (1 - p)}deg`);
    stage.style.setProperty('--s', String(0.96 + 0.04 * p));
    stage.style.setProperty('--px', `${40 * (1 - p)}px`);
  }
  const pin = $('#setup');
  if (pin && getComputedStyle($('.sticky', pin)!).position === 'sticky' && pin.offsetHeight > innerHeight) {
    const p = clamp(-pin.getBoundingClientRect().top / (pin.offsetHeight - innerHeight));
    const idx = Math.min(2, Math.floor(p * 3));
    $$('.step', pin).forEach((s, i) => { s.classList.toggle('on', i === idx); s.style.setProperty('--f', String(clamp(p * 3 - i))); });
    $$('.scene', pin).forEach(s => s.classList.toggle('on', +s.dataset.s! === idx));
  }
}
let ticking = false;
const onScroll = () => { if (!ticking) { ticking = true; requestAnimationFrame(() => { frame(); ticking = false; }); } };

/* ---------- Decorative QR codes in the setup scenes ---------- */
function initQr() {
  $$('[data-qr]').forEach(qr => {
    let seed = 11;
    const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
    const finders = [[0, 0], [18, 0], [0, 18]];
    let html = '';
    for (let y = 0; y < 25; y++) for (let x = 0; x < 25; x++) {
      let on = rnd() > 0.5;
      for (const [fx, fy] of finders) { const dx = x - fx, dy = y - fy; if (dx >= -1 && dx <= 7 && dy >= -1 && dy <= 7) on = dx >= 0 && dy >= 0 && dx <= 6 && dy <= 6 && (dx === 0 || dy === 0 || dx === 6 || dy === 6 || (dx > 1 && dx < 5 && dy > 1 && dy < 5)); }
      html += `<i style="background:${on ? '#111' : 'transparent'}"></i>`;
    }
    qr.innerHTML = html;
  });
}

/* ---------- Moments: auto-advance only while on screen; a click stops it ---------- */
let momentsRaf = 0;
function initMoments() {
  const list = $('#mlist');
  if (!list) return;
  const items = $$('.mitem', list), scenes = $$('.mscene'), setups = $$('.msetup');
  const DUR = 5200;
  let idx = 0, t0 = performance.now(), auto = true, seen = false;
  const show = (i: number) => {
    idx = i; t0 = performance.now();
    items.forEach((b, k) => { b.classList.toggle('on', k === i); b.setAttribute('aria-selected', String(k === i)); b.style.setProperty('--p', '0'); });
    scenes.forEach((s, k) => s.classList.toggle('on', k === i));
    setups.forEach((s, k) => (s.hidden = k !== i));
  };
  list.addEventListener('click', e => { const b = (e.target as Element).closest<HTMLElement>('.mitem'); if (b) { auto = false; show(+b.dataset.m!); } });
  new IntersectionObserver(([e]) => { seen = e.isIntersecting; if (seen) t0 = performance.now(); }, { threshold: 0.45 }).observe($('#moments')!);
  cancelAnimationFrame(momentsRaf);
  const tick = (t: number) => {
    if (!list.isConnected) return;
    if (auto && seen) { const p = (t - t0) / DUR; items[idx].style.setProperty('--p', String(Math.min(1, p))); if (p >= 1) show((idx + 1) % items.length); }
    momentsRaf = requestAnimationFrame(tick);
  };
  momentsRaf = requestAnimationFrame(tick);
}

/* ---------- Tools teaser tabs ---------- */
function initTabs() {
  const tabs = $('#homeTabs'), grid = $('#homeCards');
  if (!tabs || !grid) return;
  const popular = grid.dataset.popular!.split(' ');
  tabs.addEventListener('click', e => {
    const b = (e.target as Element).closest<HTMLButtonElement>('button');
    if (!b) return;
    $$('button', tabs).forEach(x => x.classList.toggle('on', x === b));
    const cat = b.dataset.cat!;
    let shown = 0;
    $$('.card-slot', grid).forEach(s => { const on = cat === 'popular' ? popular.includes(s.dataset.slug!) : s.dataset.cat === cat && shown < 6; if (on) shown++; s.hidden = !on; });
  });
}

let scrollBound = false;
document.addEventListener('astro:page-load', () => {
  if (!$('#hero')) return;
  initNumbers(); initCompare(); initQr(); initMoments(); initTabs(); frame();
  if (!scrollBound) { addEventListener('scroll', onScroll, { passive: true }); scrollBound = true; }
});
