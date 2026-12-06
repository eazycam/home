// Screen Ring Light. Turns this screen (or a spare tablet/monitor) into a soft, adjustable light for your face.
// Pure CSS colour; Wake Lock keeps the screen from sleeping while the light is on.
import { recordUse } from '../shared/trial';

const STORE = 'ez-ring-light';
type Shape = 'ring' | 'soft' | 'edge';
interface Settings { kelvin: number; brightness: number; shape: Shape; thickness: number }

/** Approximate RGB for a colour temperature in kelvin (Tanner Helland's fit), as [r, g, b] 0–255. */
export function kelvinToRgb(k: number): [number, number, number] {
  const t = k / 100;
  const c = (v: number) => Math.round(Math.min(255, Math.max(0, v)));
  const r = t <= 66 ? 255 : 329.698727446 * Math.pow(t - 60, -0.1332047592);
  const g = t <= 66 ? 99.4708025861 * Math.log(t) - 161.1195681661 : 288.1221695283 * Math.pow(t - 60, -0.0755148492);
  const b = t >= 66 ? 255 : t <= 19 ? 0 : 138.5177312231 * Math.log(t - 10) - 305.0447927307;
  return [c(r), c(g), c(b)];
}

const PRESETS: [string, number][] = [['Candle', 2700], ['Warm', 3500], ['Neutral', 4500], ['Daylight', 5600], ['Cool', 6500]];

export function mount(root: HTMLElement) {
  const saved: Partial<Settings> = (() => { try { return JSON.parse(localStorage.getItem(STORE) || '{}'); } catch { return {}; } })();
  const s: Settings = { kelvin: 4200, brightness: 90, shape: 'ring', thickness: 22, ...saved };

  root.innerHTML = `
  <div class="rl tool">
    <div class="tool-panel">
      <fieldset class="tool-group"><legend>Shape</legend>
        <div class="seg3" role="radiogroup">
          <label><input type="radio" name="shape" value="ring"> Ring</label>
          <label><input type="radio" name="shape" value="soft"> Soft panel</label>
          <label><input type="radio" name="shape" value="edge"> Edge light</label>
        </div>
      </fieldset>
      <label class="tool-field">Brightness <span class="tp-val" data-for="brightness"></span><input name="brightness" type="range" min="10" max="100" step="5"></label>
      <label class="tool-field">Warmth <span class="tp-val" data-for="kelvin"></span><input name="kelvin" type="range" min="2700" max="6500" step="100" class="rl-temp"></label>
      <div class="rl-presets">${PRESETS.map(([n, k]) => `<button type="button" class="chip-btn" data-k="${k}">${n}</button>`).join('')}</div>
      <label class="tool-field rl-thick">Ring thickness <span class="tp-val" data-for="thickness"></span><input name="thickness" type="range" min="8" max="40" step="1"></label>
      <p class="tool-note">Put this screen behind your camera, facing you. For the most light, use full screen and turn your screen brightness up. A second monitor or tablet works best.</p>
    </div>
    <div class="tool-stage">
      <div class="rl-light" role="img" aria-label="Light preview"><span class="rl-hint">Tap or press Esc to exit</span></div>
      <div class="tool-bar">
        <button class="btn btn-primary" data-act="full" type="button">Full screen</button>
        <span class="small rl-info"></span>
      </div>
    </div>
  </div>`;

  const $ = <T extends Element = HTMLElement>(sel: string) => root.querySelector<T>(sel)!;
  const light = $('.rl-light');
  let wake: any = null, counted = false;

  const save = () => { try { localStorage.setItem(STORE, JSON.stringify(s)); } catch { /* storage blocked */ } };
  const apply = () => {
    const [r, g, b] = kelvinToRgb(s.kelvin);
    light.style.setProperty('--rl-color', `rgb(${r}, ${g}, ${b})`);
    light.style.setProperty('--rl-t', String(s.thickness));   // unitless: CSS multiplies it into the size it needs
    light.style.opacity = String(s.brightness / 100);
    light.dataset.shape = s.shape;
    $('.rl-thick').hidden = s.shape === 'soft';
    root.querySelectorAll<HTMLElement>('.tp-val').forEach(v => (v.textContent = v.dataset.for === 'kelvin' ? `${s.kelvin} K` : v.dataset.for === 'thickness' ? `${s.thickness}%` : `${s.brightness}%`));
    root.querySelectorAll<HTMLElement>('.chip-btn').forEach(c => c.classList.toggle('on', +c.dataset.k! === s.kelvin));
    $('.rl-info').textContent = `${PRESETS.find(([, k]) => k === s.kelvin)?.[0] ?? 'Custom'} · ${s.kelvin} K`;
  };

  (['brightness', 'kelvin', 'thickness'] as const).forEach(n => {
    const el = $<HTMLInputElement>(`[name="${n}"]`); el.value = String(s[n]);
    el.addEventListener('input', () => { s[n] = +el.value; apply(); save(); });
  });
  root.querySelectorAll<HTMLInputElement>('[name="shape"]').forEach(r => {
    r.checked = r.value === s.shape;
    r.addEventListener('change', () => { s.shape = r.value as Shape; apply(); save(); });
  });
  root.querySelectorAll<HTMLElement>('.chip-btn').forEach(c => c.addEventListener('click', () => { s.kelvin = +c.dataset.k!; $<HTMLInputElement>('[name="kelvin"]').value = String(s.kelvin); apply(); save(); }));

  // Full screen: the light fills the display, the screen is kept awake, and a tap or Esc brings you back.
  const enter = async () => {
    if (!counted) { recordUse('ring-light'); counted = true; }
    try { await light.requestFullscreen(); } catch { light.classList.add('rl-faux'); }   // iPhone Safari has no element full screen
    try { wake = await (navigator as any).wakeLock?.request('screen'); } catch { /* not supported or denied */ }
  };
  const exit = () => { if (document.fullscreenElement) document.exitFullscreen().catch(() => {}); light.classList.remove('rl-faux'); };
  $('[data-act="full"]').addEventListener('click', enter);
  light.addEventListener('click', () => { if (document.fullscreenElement === light || light.classList.contains('rl-faux')) exit(); });
  document.addEventListener('keydown', e => { if (e.key === 'Escape' && light.classList.contains('rl-faux')) exit(); });
  document.addEventListener('fullscreenchange', () => { if (!document.fullscreenElement) { wake?.release?.(); wake = null; } });
  apply();
}
