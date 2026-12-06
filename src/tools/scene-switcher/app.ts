// Countdown & Scene Switcher. Control scenes here; show them in an output window (screen-share it or capture it in OBS),
// or add per-scene links to OBS as browser sources. Keys 1–5 switch scenes.
import { recordUse } from '../shared/trial';
import { DEFAULT_STATE, SCENES, SCENE_CSS, mmss, remaining, sceneHtml, toParams, type SceneState } from './render';

const STORE = 'ez-scenes';

export function mount(root: HTMLElement) {
  const saved: Partial<SceneState> = (() => { try { return JSON.parse(localStorage.getItem(STORE) || '{}'); } catch { return {}; } })();
  const s: SceneState = { ...DEFAULT_STATE, ...saved, endsAt: null };
  let minutes = 5, counted = false;
  const channel = new BroadcastChannel('ez-scenes');

  root.innerHTML = `
  <style>${SCENE_CSS}</style>
  <div class="ss tool">
    <div class="tool-panel">
      <fieldset class="tool-group"><legend>Scene</legend>
        <div class="ss-scenes">${SCENES.map(x => `<button type="button" class="ss-btn" data-scene="${x.id}"><kbd>${x.key}</kbd>${x.label}</button>`).join('')}</div>
      </fieldset>
      <fieldset class="tool-group"><legend>Countdown</legend>
        <div class="rl-presets">${[1, 3, 5, 10].map(m => `<button type="button" class="chip-btn" data-min="${m}">${m} min</button>`).join('')}</div>
        <div class="tool-bar"><button class="btn btn-primary" data-act="count" type="button">Start countdown</button><button class="btn btn-ghost" data-act="clear" type="button">Clear</button></div>
      </fieldset>
      <label class="tool-field">Stream title<input name="title" maxlength="60"></label>
      <label class="tool-field">Message<input name="subtitle" maxlength="90"></label>
      <div class="tool-row">
        <label class="tool-field">Style<select name="theme"><option value="brand">Colour</option><option value="dark">Dark</option><option value="light">Light</option></select></label>
        <label class="tool-field">Colour<input name="color" type="color"></label>
      </div>
    </div>
    <div class="tool-stage">
      <div class="ss-stage"></div>
      <div class="tool-bar">
        <button class="btn btn-primary" data-act="window" type="button">Open output window</button>
        <button class="btn btn-ghost" data-act="full" type="button">Full screen</button>
        <button class="btn btn-ghost" data-act="copy" type="button">Copy OBS link for this scene</button>
        <span class="small ss-note" aria-live="polite"></span>
      </div>
      <p class="tool-note">Share the output window in Zoom or Meet, or capture it in OBS (Window Capture). For OBS browser sources, copy a link per scene; a countdown in the link keeps running on its own.</p>
    </div>
  </div>`;

  const $ = <T extends Element = HTMLElement>(sel: string) => root.querySelector<T>(sel)!;
  const stage = $('.ss-stage'), note = $('.ss-note');

  const draw = () => {
    stage.innerHTML = sceneHtml(s);
    root.querySelectorAll<HTMLElement>('.ss-btn').forEach(b => b.classList.toggle('on', b.dataset.scene === s.scene));
    root.querySelectorAll<HTMLElement>('[data-min]').forEach(b => b.classList.toggle('on', +b.dataset.min! === minutes));
  };
  const update = (patch: Partial<SceneState>) => {
    Object.assign(s, patch);
    draw();
    channel.postMessage({ ...s });
    try { localStorage.setItem(STORE, JSON.stringify({ ...s, endsAt: null })); } catch { /* storage blocked */ }
    if (!counted) { recordUse('scene-switcher'); counted = true; }
  };

  root.querySelectorAll<HTMLElement>('.ss-btn').forEach(b => b.addEventListener('click', () => update({ scene: b.dataset.scene as SceneState['scene'] })));
  root.querySelectorAll<HTMLElement>('[data-min]').forEach(b => b.addEventListener('click', () => { minutes = +b.dataset.min!; draw(); }));
  $('[data-act="count"]').addEventListener('click', () => update({ endsAt: Date.now() + minutes * 60_000, scene: s.scene === 'starting' || s.scene === 'brb' ? s.scene : 'starting' }));
  $('[data-act="clear"]').addEventListener('click', () => update({ endsAt: null }));
  (['title', 'subtitle', 'theme', 'color'] as const).forEach(n => {
    const el = $<HTMLInputElement>(`[name="${n}"]`); el.value = String(s[n]);
    el.addEventListener('input', () => update({ [n]: el.value } as Partial<SceneState>));
  });

  $('[data-act="window"]').addEventListener('click', () => {
    const w = window.open(`/scene-output/?${toParams(s)}`, 'ez-scene-output', 'popup,width=1280,height=720');
    if (!w) note.textContent = 'Your browser blocked the window. Allow pop-ups for this site and try again.';
    else setTimeout(() => channel.postMessage({ ...s }), 400);
  });
  $('[data-act="full"]').addEventListener('click', () => stage.requestFullscreen?.().catch(() => {}));
  $('[data-act="copy"]').addEventListener('click', async () => {
    const link = `${location.origin}/scene-output/?${toParams(s)}`;
    try { await navigator.clipboard.writeText(link); note.textContent = 'Link copied. Add it to OBS as a Browser source (1920 × 1080).'; }
    catch { note.textContent = link; }
  });

  // Keys 1–5 switch scenes while this page is open (never while typing).
  document.addEventListener('keydown', e => {
    if (!root.isConnected || e.metaKey || e.ctrlKey || e.altKey) return;
    if ((e.target as Element).matches('input, textarea, select')) return;
    const sc = SCENES.find(x => x.key === e.key);
    if (sc) { e.preventDefault(); update({ scene: sc.id }); }
  });
  // Tick the countdown.
  setInterval(() => { if (s.endsAt && root.isConnected) { const c = stage.querySelector('.ss-count'); const left = remaining(s); if (c && left != null) { c.textContent = mmss(left); c.removeAttribute('hidden'); } } }, 250);
  draw();
}
