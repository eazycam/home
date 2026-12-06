// Screen Ring Light. A screen gives off the most light full screen, pure white, at full brightness, so that's one tap
// away. The best results come from a second screen (phone or tablet) in front of you: a QR code opens the light there.
// "Check my lighting" shows your camera inside the light with a live face-brightness reading.
import qrcode from 'qrcode-generator';
import { recordUse } from '../shared/trial';
import { describeMediaError } from '../shared/media';

const STORE = 'ez-ring-light-v2';
type Shape = 'soft' | 'ring' | 'edge';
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

const PRESETS: [string, number][] = [['Warm', 3500], ['Neutral', 4500], ['Daylight', 5600], ['Cool', 6500]];

export function mount(root: HTMLElement) {
  const saved: Partial<Settings> = (() => { try { return JSON.parse(localStorage.getItem(STORE) || '{}'); } catch { return {}; } })();
  const s: Settings = { kelvin: 5600, brightness: 100, shape: 'soft', thickness: 22, ...saved };
  const lightUrl = `${location.origin}/tools/ring-light/?light=on`;

  root.innerHTML = `
  <div class="rl tool">
    <div class="tool-panel">
      <div class="rl-steps">
        <b>For the most light</b>
        <ol><li>Turn your screen brightness all the way up.</li><li>Place the screen in front of you, just behind your camera.</li><li>Press <em>Turn on light</em>.</li></ol>
      </div>
      <fieldset class="tool-group"><legend>Shape</legend>
        <div class="seg3" role="radiogroup">
          <label><input type="radio" name="shape" value="soft"> Soft panel</label>
          <label><input type="radio" name="shape" value="ring"> Ring</label>
          <label><input type="radio" name="shape" value="edge"> Edge light</label>
        </div>
      </fieldset>
      <label class="tool-field">Warmth <span class="tp-val" data-for="kelvin"></span><input name="kelvin" type="range" min="2700" max="6500" step="100" class="rl-temp"></label>
      <div class="rl-presets">${PRESETS.map(([n, k]) => `<button type="button" class="chip-btn" data-k="${k}">${n}</button>`).join('')}</div>
      <label class="tool-field">Brightness <span class="tp-val" data-for="brightness"></span><input name="brightness" type="range" min="20" max="100" step="5"></label>
      <label class="tool-field rl-thick">Thickness <span class="tp-val" data-for="thickness"></span><input name="thickness" type="range" min="8" max="40" step="1"></label>
      <div class="rl-qr" data-url="${lightUrl}">
        <div class="rl-qr-code"></div>
        <div><b>Use your phone or tablet as the light</b><span>Scan to open it there, then prop it up in front of you. A second screen lights your face far better than the one you’re looking at.</span></div>
      </div>
    </div>
    <div class="tool-stage">
      <div class="rl-light" role="img" aria-label="Light preview">
        <div class="rl-cam" hidden><video muted playsinline></video><span class="rl-meter" aria-live="polite"></span></div>
        <span class="rl-hint">Tap or press Esc to turn off</span>
      </div>
      <div class="tool-bar">
        <button class="btn btn-primary rl-big" data-act="on" type="button">Turn on light</button>
        <button class="btn btn-ghost" data-act="cam" type="button">Check my lighting</button>
        <span class="small rl-info"></span>
      </div>
      <p class="rl-msg tool-msg" role="status"></p>
    </div>
  </div>`;

  const $ = <T extends Element = HTMLElement>(sel: string) => root.querySelector<T>(sel)!;
  const light = $('.rl-light'), camBox = $('.rl-cam'), video = $<HTMLVideoElement>('.rl-cam video'), meter = $('.rl-meter'), msg = $('.rl-msg');
  let wake: any = null, counted = false, cam: MediaStream | null = null, meterTimer = 0;

  const save = () => { try { localStorage.setItem(STORE, JSON.stringify(s)); } catch { /* storage blocked */ } };
  const apply = () => {
    const [r, g, b] = kelvinToRgb(s.kelvin);
    light.style.setProperty('--rl-color', `rgb(${r}, ${g}, ${b})`);
    light.style.setProperty('--rl-t', String(s.thickness));
    light.style.opacity = String(s.brightness / 100);
    light.dataset.shape = s.shape;
    $('.rl-thick').hidden = s.shape === 'soft';
    root.querySelectorAll<HTMLElement>('.tp-val').forEach(v => (v.textContent = v.dataset.for === 'kelvin' ? `${s.kelvin} K` : v.dataset.for === 'thickness' ? `${s.thickness}%` : `${s.brightness}%`));
    root.querySelectorAll<HTMLElement>('.chip-btn').forEach(c => c.classList.toggle('on', +c.dataset.k! === s.kelvin));
    $('.rl-info').textContent = s.brightness < 100 ? `Brightness ${s.brightness}%. Set it to 100% for the most light.` : '';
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

  // QR code that opens the light on another device.
  const qr = qrcode(0, 'M'); qr.addData(lightUrl); qr.make();
  $('.rl-qr-code').innerHTML = qr.createSvgTag({ cellSize: 3, margin: 2, scalable: true });

  // Full screen light. Wake Lock keeps the screen on; a tap or Esc turns it off.
  const on = async () => {
    if (!counted) { recordUse('ring-light'); counted = true; }
    try { await light.requestFullscreen({ navigationUI: 'hide' }); } catch { light.classList.add('rl-faux'); }   // iPhone Safari: fill the page instead
    try { wake = await (navigator as any).wakeLock?.request('screen'); } catch { /* not supported */ }
  };
  const off = () => { if (document.fullscreenElement) document.exitFullscreen().catch(() => {}); light.classList.remove('rl-faux'); };
  $('[data-act="on"]').addEventListener('click', on);
  light.addEventListener('click', e => { if ((document.fullscreenElement === light || light.classList.contains('rl-faux')) && !(e.target as Element).closest('.rl-cam')) off(); });
  document.addEventListener('keydown', e => { if (e.key === 'Escape') light.classList.remove('rl-faux'); });
  document.addEventListener('fullscreenchange', () => { if (!document.fullscreenElement) { wake?.release?.(); wake = null; } });

  // Check my lighting: camera preview inside the light, with the average brightness of the middle of the frame (your face).
  const sample = document.createElement('canvas'); sample.width = 64; sample.height = 48;
  const sctx = sample.getContext('2d', { willReadFrequently: true })!;
  const measure = () => {
    if (!video.videoWidth) return;
    sctx.drawImage(video, video.videoWidth * 0.3, video.videoHeight * 0.2, video.videoWidth * 0.4, video.videoHeight * 0.6, 0, 0, 64, 48);
    const d = sctx.getImageData(0, 0, 64, 48).data;
    let sum = 0; for (let i = 0; i < d.length; i += 4) sum += 0.2126 * d[i] + 0.7152 * d[i + 1] + 0.0722 * d[i + 2];
    const pct = Math.round((sum / (d.length / 4)) / 255 * 100);
    meter.textContent = `Face brightness ${pct}% · ${pct < 35 ? 'too dark, add light' : pct > 80 ? 'very bright' : 'good'}`;
    meter.dataset.level = pct < 35 ? 'low' : pct > 80 ? 'high' : 'ok';
  };
  $('[data-act="cam"]').addEventListener('click', async () => {
    msg.textContent = '';
    if (cam) { cam.getTracks().forEach(t => t.stop()); cam = null; camBox.hidden = true; clearInterval(meterTimer); $('[data-act="cam"]').textContent = 'Check my lighting'; return; }
    try { cam = await navigator.mediaDevices.getUserMedia({ video: { width: { ideal: 640 } }, audio: false }); }
    catch (e) { msg.textContent = describeMediaError(e); return; }
    video.srcObject = cam; await video.play(); camBox.hidden = false;
    meterTimer = window.setInterval(measure, 400); measure();
    $('[data-act="cam"]').textContent = 'Hide camera';
  });

  // Arrived from the QR code: browsers need one tap before full screen, so offer a big tap target.
  if (new URLSearchParams(location.search).get('light') === 'on') {
    const tap = document.createElement('button');
    tap.className = 'rl-tapstart'; tap.type = 'button';
    tap.innerHTML = '<b>Tap to turn on the light</b><span>Turn your screen brightness all the way up first.</span>';
    tap.addEventListener('click', () => { tap.remove(); on(); });
    document.body.append(tap);
  }
  apply();
}
