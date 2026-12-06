// OBS Stream Overlays: edit, preview, then add the link to OBS as a browser source (1920 × 1080).
import { recordUse } from '../shared/trial';
import { DEFAULTS, OVERLAY_CSS, overlayHtml, toParams, type Overlay, type OverlayType } from './render';

const STORE = 'ez-obs-overlay';
const TYPES: [OverlayType, string][] = [['lower', 'Lower third'], ['frame', 'Camera frame'], ['live', 'Live badge'], ['social', 'Social handles']];

export function mount(root: HTMLElement) {
  const saved: Partial<Overlay> = (() => { try { return JSON.parse(localStorage.getItem(STORE) || '{}'); } catch { return {}; } })();
  const o: Overlay = { ...DEFAULTS, ...saved };
  root.innerHTML = `
  <style>${OVERLAY_CSS}</style>
  <div class="ov tool">
    <div class="tool-panel">
      <fieldset class="tool-group"><legend>Overlay</legend>
        <div class="seg2x2" role="radiogroup">${TYPES.map(([v, n]) => `<label><input type="radio" name="type" value="${v}"> ${n}</label>`).join('')}</div>
      </fieldset>
      <label class="tool-field" data-for="name">Name<input name="name" maxlength="40"></label>
      <label class="tool-field" data-for="title">Title<input name="title" maxlength="70"></label>
      <label class="tool-field" data-for="handles">Handles (separate with ·)<textarea name="handles" rows="3"></textarea></label>
      <div class="tool-row">
        <label class="tool-field">Colour<input name="color" type="color"></label>
        <label class="tool-field">Corner<select name="corner"><option value="bl">Bottom left</option><option value="br">Bottom right</option><option value="tl">Top left</option><option value="tr">Top right</option></select></label>
      </div>
    </div>
    <div class="tool-stage">
      <div class="ov-preview"><div class="ovl-stage"></div></div>
      <div class="ov-link">
        <label class="tool-field">OBS browser source link<input class="ov-url" readonly></label>
        <div class="tool-bar"><button class="btn btn-primary" data-act="copy" type="button">Copy link for OBS</button><a class="btn btn-ghost" data-act="open" target="_blank" rel="noopener">Open overlay</a><span class="small ov-copied" aria-live="polite"></span></div>
        <ol class="ov-howto"><li>In OBS, click <b>+</b> under Sources and choose <b>Browser</b>.</li><li>Paste the link, set width <b>1920</b> and height <b>1080</b>.</li><li>Put it above your camera. The background stays see-through.</li></ol>
      </div>
    </div>
  </div>`;
  const $ = <T extends Element = HTMLElement>(s: string) => root.querySelector<T>(s)!;
  const stage = $('.ovl-stage'), preview = $('.ov-preview'), url = $<HTMLInputElement>('.ov-url');
  let counted = false;

  const render = () => {
    stage.innerHTML = overlayHtml(o);
    const link = `${location.origin}/overlay/?${toParams(o)}`;
    url.value = link; ($('[data-act="open"]') as HTMLAnchorElement).href = link;
    $('[data-for="handles"]').hidden = o.type !== 'social';
    $('[data-for="name"]').hidden = o.type === 'social' || o.type === 'live';
    $('[data-for="title"]').hidden = o.type === 'frame' || o.type === 'social';
    try { localStorage.setItem(STORE, JSON.stringify(o)); } catch { /* storage blocked */ }
  };
  const fit = () => stage.style.setProperty('transform', `scale(${preview.clientWidth / 1920})`);
  new ResizeObserver(fit).observe(preview);

  root.querySelectorAll<HTMLInputElement>('[name="type"]').forEach(r => { r.checked = r.value === o.type; r.addEventListener('change', () => { o.type = r.value as OverlayType; render(); }); });
  (['name', 'title', 'handles', 'color', 'corner'] as const).forEach(n => {
    const el = $<HTMLInputElement>(`[name="${n}"]`); el.value = o[n];
    el.addEventListener('input', () => { (o as any)[n] = el.value; render(); });
  });
  $('[data-act="copy"]').addEventListener('click', async () => {
    if (!counted) { recordUse('obs-overlays'); counted = true; }
    try { await navigator.clipboard.writeText(url.value); $('.ov-copied').textContent = 'Copied. Paste it into OBS.'; }
    catch { url.select(); $('.ov-copied').textContent = 'Press Ctrl+C (⌘C on Mac) to copy.'; }
  });
  render(); fit();
}
