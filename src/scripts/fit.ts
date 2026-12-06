// Scaling for fixed-size scenes.
// .fit[data-w]: a design-size UI (e.g. 440 × 264 preview) scaled to its box's width.
// [data-fit-w]: a whole device scene scaled down to fit narrow screens, giving back the layout space scale() keeps.
export function scaleFit() {
  document.querySelectorAll<HTMLElement>('[data-fit-w]').forEach(el => {
    const par = el.parentElement!, ps = getComputedStyle(par);
    const box = par.clientWidth - parseFloat(ps.paddingLeft) - parseFloat(ps.paddingRight);
    const w = +el.dataset.fitW!, h = +el.dataset.fitH!, k = Math.min(1, box / w);
    el.style.width = `${w}px`; el.style.height = `${h}px`;
    el.style.transform = k < 1 ? `scale(${k})` : '';
    el.style.marginBottom = k < 1 ? `${-(1 - k) * h}px` : '';
    el.style.marginRight = k < 1 ? `${-(1 - k) * w}px` : '';
  });
  const st = document.querySelector<HTMLElement>('.stage');
  if (st) st.style.setProperty('--k', String(Math.min(1, st.clientWidth / 1120)));
}

export function fitAll() {
  scaleFit();
  document.querySelectorAll<HTMLElement>('.fit').forEach(f => { if (f.offsetWidth) f.style.setProperty('--k', String(f.offsetWidth / +f.dataset.w!)); });
}

let observer: ResizeObserver | undefined;
export function watchFit() {
  fitAll();
  observer?.disconnect();
  observer = new ResizeObserver(() => fitAll());
  observer.observe(document.body);
}
