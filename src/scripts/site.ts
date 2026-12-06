// Site-wide behaviour: theme, mobile menu, reveal-on-scroll. Re-runs after each client-side navigation.
const $ = <T extends Element = HTMLElement>(s: string, r: ParentNode = document) => r.querySelector<T>(s);

function initTheme() {
  $('#theme')?.addEventListener('click', () => {
    const next = document.documentElement.dataset.theme === 'dark' ? 'light' : 'dark';
    document.documentElement.dataset.theme = next;
    try { localStorage.setItem('theme', next); } catch {}
  });
}

function initMenu() {
  const nav = $('.nav'), btn = $('#menuBtn');
  if (!nav || !btn) return;
  const set = (open: boolean) => { nav.classList.toggle('open', open); btn.setAttribute('aria-expanded', String(open)); btn.setAttribute('aria-label', open ? 'Close menu' : 'Open menu'); };
  btn.addEventListener('click', () => set(!nav.classList.contains('open')));
  $('#mainNav')?.addEventListener('click', e => { if ((e.target as Element).closest('a')) set(false); });
  document.addEventListener('keydown', e => { if (e.key === 'Escape') set(false); });
}

function initReveal() {
  const io = new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting) { e.target.classList.add('in'); io.unobserve(e.target); } }), { threshold: 0.1 });
  document.querySelectorAll('.reveal').forEach(el => io.observe(el));
}

import { watchFit } from './fit';

document.addEventListener('astro:page-load', () => { initTheme(); initMenu(); initReveal(); watchFit(); });
