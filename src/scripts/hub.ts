// Tools hub: search box and category tabs filter the server-rendered cards.
document.addEventListener('astro:page-load', () => {
  const q = document.querySelector<HTMLInputElement>('#q'), tabs = document.querySelector<HTMLElement>('#hubTabs');
  if (!q || !tabs) return;
  let cat = 'all';
  const filter = () => {
    const term = q.value.toLowerCase().trim();
    document.querySelectorAll<HTMLElement>('.grp').forEach(g => {
      let shown = 0;
      g.querySelectorAll<HTMLElement>('.tcard').forEach(c => { const on = (cat === 'all' || c.dataset.cat === cat) && (!term || c.dataset.k!.includes(term)); c.classList.toggle('hide', !on); shown += +on; });
      g.hidden = !shown;
    });
    document.querySelector<HTMLElement>('#hubEmpty')!.style.display = document.querySelectorAll('.grp:not([hidden])').length ? 'none' : 'block';
  };
  q.addEventListener('input', filter);
  tabs.addEventListener('click', e => { const b = (e.target as Element).closest<HTMLButtonElement>('button'); if (!b) return; tabs.querySelectorAll('button').forEach(x => x.classList.toggle('on', x === b)); cat = b.dataset.cat!; filter(); });
  document.addEventListener('keydown', e => { if (e.key === '/' && document.activeElement?.tagName !== 'INPUT' && document.contains(q)) { e.preventDefault(); q.focus(); } });
});
