// Photo Background Remover. Two free Google MediaPipe models run in the browser:
//  - Automatic: the selfie multiclass segmenter finds people (hair, face, body, clothes).
//  - Tap to select: the interactive "magic touch" segmenter keeps whatever you tap (products, pets, objects); tap again to add.
// The photo never leaves the device; models load from Google's CDN the first time.
import { recordUse } from '../shared/trial';
import { loadVision } from '../shared/vision';

const BASE = 'https://storage.googleapis.com/mediapipe-models';
const PEOPLE_MODEL = `${BASE}/image_segmenter/selfie_multiclass_256x256/float32/latest/selfie_multiclass_256x256.tflite`;
const TAP_MODEL = `${BASE}/interactive_segmenter/magic_touch/float32/latest/magic_touch.tflite`;
const MAX_SIDE = 2048;
type Mode = 'auto' | 'tap';
type Bg = 'none' | 'white' | 'colour' | 'blur';

export function mount(root: HTMLElement) {
  root.innerHTML = `
  <div class="pr tool">
    <div class="tool-panel">
      <fieldset class="tool-group"><legend>Find what to keep</legend>
        <div class="seg3 seg-2" role="radiogroup"><label><input type="radio" name="mode" value="auto" checked> People (automatic)</label><label><input type="radio" name="mode" value="tap"> Tap to select</label></div>
      </fieldset>
      <p class="tool-note pr-tip" data-for="tap">Tap the object you want to keep. Tap again to add more. Works for products, pets and things on a desk.</p>
      <fieldset class="tool-group"><legend>New background</legend>
        <div class="seg2x2" role="radiogroup">${([['none', 'Transparent'], ['white', 'White'], ['colour', 'Colour'], ['blur', 'Blurred']] as const).map(([v, n]) => `<label><input type="radio" name="bg" value="${v}" ${v === 'none' ? 'checked' : ''}> ${n}</label>`).join('')}</div>
      </fieldset>
      <label class="tool-field" data-for="colour">Colour<input type="color" name="color" value="#1EA73F"></label>
      <label class="tool-field">Edge softness <span class="tp-val" data-v="edge"></span><input type="range" name="edge" min="0" max="6" step="0.5" value="1.5"></label>
      <p class="tool-note">Runs in your browser. Your photo is never uploaded. The first time, the model downloads (a few seconds).</p>
    </div>
    <div class="tool-stage">
      <label class="pr-drop"><input type="file" accept="image/*" hidden><b>Drop a photo here</b><span>or click to choose one · JPG, PNG or WebP</span></label>
      <div class="pr-grid" hidden>
        <figure><canvas class="pr-src"></canvas><figcaption>Original <span class="pr-hint" data-for="tap">· tap what to keep</span></figcaption></figure>
        <figure><div class="pr-checker"><canvas class="pr-out"></canvas></div><figcaption>Result</figcaption></figure>
      </div>
      <div class="tool-bar">
        <button class="btn btn-primary" data-act="png" type="button" disabled>Download PNG</button>
        <button class="btn btn-ghost" data-act="jpg" type="button" disabled>Download JPG</button>
        <button class="btn btn-ghost" data-act="clear" type="button" hidden>Clear selection</button>
        <button class="btn btn-ghost" data-act="new" type="button" hidden>New photo</button>
        <span class="small pr-status" aria-live="polite"></span>
      </div>
      <p class="tool-msg" role="status"></p>
    </div>
  </div>`;

  const $ = <T extends Element = HTMLElement>(s: string) => root.querySelector<T>(s)!;
  const src = $<HTMLCanvasElement>('.pr-src'), out = $<HTMLCanvasElement>('.pr-out');
  const sctx = src.getContext('2d', { willReadFrequently: true })!, octx = out.getContext('2d', { willReadFrequently: true })!;
  const alpha = document.createElement('canvas'), actx = alpha.getContext('2d', { willReadFrequently: true })!;   // mask, any size
  const status = (t: string) => ($('.pr-status').textContent = t), msg = (t: string) => ($('.tool-msg').textContent = t);
  let mode: Mode = 'auto', bg: Bg = 'none', people: any = null, tapper: any = null, name = 'photo', hasMask = false;
  let tapMask: Float32Array | null = null, tapW = 0, tapH = 0;

  const showFor = () => root.querySelectorAll<HTMLElement>('[data-for]').forEach(el => (el.hidden = el.dataset.for === 'tap' ? mode !== 'tap' : el.dataset.for === 'colour' ? bg !== 'colour' : false));
  const getPeople = async () => { const { vision, files } = await loadVision(); return people ||= await vision.ImageSegmenter.createFromOptions(files, { baseOptions: { modelAssetPath: PEOPLE_MODEL }, runningMode: 'IMAGE', outputConfidenceMasks: true, outputCategoryMask: false }); };
  const getTapper = async () => { const { vision, files } = await loadVision(); return tapper ||= await vision.InteractiveSegmenterLegacy.createFromOptions(files, { baseOptions: { modelAssetPath: TAP_MODEL }, outputConfidenceMasks: true, outputCategoryMask: false }); };

  /** Store a mask (values 0–1, 1 = keep) into the alpha canvas. */
  const setMask = (f: Float32Array, w: number, h: number, invert = false) => {
    alpha.width = w; alpha.height = h;
    const img = actx.createImageData(w, h), d = img.data;
    for (let i = 0, j = 0; i < f.length; i++, j += 4) { const a = invert ? 1 - f[i] : f[i]; d[j] = d[j + 1] = d[j + 2] = 255; d[j + 3] = Math.max(0, Math.min(255, a * 255)); }
    actx.putImageData(img, 0, 0);
    hasMask = true;
  };

  // Draw the result: new background, then the photo cut out by the (softened, upscaled) mask.
  const compose = () => {
    const W = src.width, H = src.height;
    out.width = W; out.height = H;
    octx.clearRect(0, 0, W, H);
    if (!hasMask) { octx.drawImage(src, 0, 0); return; }
    const cut = document.createElement('canvas'); cut.width = W; cut.height = H;
    const cctx = cut.getContext('2d')!;
    cctx.drawImage(src, 0, 0);
    cctx.globalCompositeOperation = 'destination-in';
    cctx.filter = `blur(${+$<HTMLInputElement>('[name="edge"]').value * Math.max(1, W / 1000)}px)`;
    cctx.drawImage(alpha, 0, 0, W, H);
    if (bg === 'white') { octx.fillStyle = '#fff'; octx.fillRect(0, 0, W, H); }
    else if (bg === 'colour') { octx.fillStyle = $<HTMLInputElement>('[name="color"]').value; octx.fillRect(0, 0, W, H); }
    else if (bg === 'blur') { octx.filter = `blur(${Math.round(W / 60)}px)`; octx.drawImage(src, -W * 0.03, -H * 0.03, W * 1.06, H * 1.06); octx.filter = 'none'; }
    octx.drawImage(cut, 0, 0);
    if (bg === 'white' || bg === 'colour') {   // guarantee an opaque result even where the soft edge leaves partial alpha
      octx.globalCompositeOperation = 'destination-over'; octx.fillStyle = bg === 'white' ? '#fff' : $<HTMLInputElement>('[name="color"]').value; octx.fillRect(0, 0, W, H); octx.globalCompositeOperation = 'source-over';
    }
    ['png', 'jpg'].forEach(k => ($<HTMLButtonElement>(`[data-act="${k}"]`).disabled = false));
  };

  const runAuto = async () => {
    status('Finding the person…'); msg('');
    try {
      const seg = await getPeople();
      const res = seg.segment(src);
      const bgMask = res.confidenceMasks[0];   // class 0 = background
      setMask(bgMask.getAsFloat32Array(), bgMask.width, bgMask.height, true);
      res.close?.();
      compose(); status('Done'); recordUse('photo-bg-remover');
    } catch { status(''); msg('The model couldn’t load. Check your connection and try again.'); }
  };

  const runTap = async (x: number, y: number) => {
    status('Selecting…'); msg('');
    try {
      const seg = await getTapper();
      const res = seg.segment(src, { keypoint: { x, y } });
      const m = res.confidenceMasks[0], f = m.getAsFloat32Array();
      if (!tapMask || tapW !== m.width || tapH !== m.height) { tapMask = new Float32Array(f.length); tapW = m.width; tapH = m.height; }
      for (let i = 0; i < f.length; i++) tapMask[i] = Math.max(tapMask[i], f[i]);   // each tap adds to the selection
      res.close?.();
      setMask(tapMask, tapW, tapH);
      $('[data-act="clear"]').hidden = false;
      compose(); status('Done'); recordUse('photo-bg-remover');
    } catch { status(''); msg('The selection model couldn’t load. Check your connection and try again.'); }
  };

  const load = (file: File) => {
    if (!file.type.startsWith('image/')) { msg('That file isn’t an image. Choose a JPG, PNG or WebP.'); return; }
    name = file.name.replace(/\.[^.]+$/, '') || 'photo';
    const img = new Image();
    img.onload = () => {
      const k = Math.min(1, MAX_SIDE / Math.max(img.width, img.height));
      src.width = Math.round(img.width * k); src.height = Math.round(img.height * k);
      sctx.drawImage(img, 0, 0, src.width, src.height);
      hasMask = false; tapMask = null;
      $('.pr-drop').hidden = true; $('.pr-grid').hidden = false; $('[data-act="new"]').hidden = false; $('[data-act="clear"]').hidden = true;
      compose();
      if (mode === 'auto') runAuto(); else status('Tap what you want to keep');
    };
    img.onerror = () => msg('That image couldn’t be opened. Try another file.');
    img.src = URL.createObjectURL(file);
  };

  // Input: click, drop, or paste.
  const input = $<HTMLInputElement>('.pr-drop input');
  input.addEventListener('change', () => input.files?.[0] && load(input.files[0]));
  const drop = $('.pr-drop');
  ['dragenter', 'dragover'].forEach(t => drop.addEventListener(t, e => { e.preventDefault(); drop.classList.add('over'); }));
  ['dragleave', 'drop'].forEach(t => drop.addEventListener(t, e => { e.preventDefault(); drop.classList.remove('over'); }));
  drop.addEventListener('drop', e => { const f = (e as DragEvent).dataTransfer?.files[0]; if (f) load(f); });
  document.addEventListener('paste', e => { const f = [...(e.clipboardData?.files || [])].find(x => x.type.startsWith('image/')); if (f && root.isConnected) load(f); });

  src.addEventListener('click', e => {
    if (mode !== 'tap' || $('.pr-grid').hidden) return;
    const r = src.getBoundingClientRect();
    runTap((e.clientX - r.left) / r.width, (e.clientY - r.top) / r.height);
  });
  root.querySelectorAll<HTMLInputElement>('[name="mode"]').forEach(r => r.addEventListener('change', () => {
    mode = r.value as Mode; showFor(); hasMask = false; tapMask = null; $('[data-act="clear"]').hidden = true;
    if ($('.pr-grid').hidden) return;
    compose(); if (mode === 'auto') runAuto(); else status('Tap what you want to keep');
  }));
  root.querySelectorAll<HTMLInputElement>('[name="bg"]').forEach(r => r.addEventListener('change', () => { bg = r.value as Bg; showFor(); compose(); }));
  $('[name="color"]').addEventListener('input', compose);
  const edgeVal = () => ($('[data-v="edge"]').textContent = $<HTMLInputElement>('[name="edge"]').value);
  $('[name="edge"]').addEventListener('input', () => { edgeVal(); compose(); });
  $('[data-act="clear"]').addEventListener('click', () => { tapMask = null; hasMask = false; $('[data-act="clear"]').hidden = true; compose(); status('Tap what you want to keep'); });
  $('[data-act="new"]').addEventListener('click', () => { $('.pr-drop').hidden = false; $('.pr-grid').hidden = true; input.value = ''; status(''); ['png', 'jpg'].forEach(k => ($<HTMLButtonElement>(`[data-act="${k}"]`).disabled = true)); });
  const save = (type: 'png' | 'jpg') => {
    let canvas = out;
    if (type === 'jpg' && bg === 'none') {   // JPG has no transparency: put it on white
      canvas = document.createElement('canvas'); canvas.width = out.width; canvas.height = out.height;
      const g = canvas.getContext('2d')!; g.fillStyle = '#fff'; g.fillRect(0, 0, out.width, out.height); g.drawImage(out, 0, 0);
    }
    canvas.toBlob(b => { if (!b) return; const a = document.createElement('a'); a.href = URL.createObjectURL(b); a.download = `${name}-no-background.${type}`; document.body.append(a); a.click(); a.remove(); }, type === 'png' ? 'image/png' : 'image/jpeg', 0.92);
  };
  $('[data-act="png"]').addEventListener('click', () => save('png'));
  $('[data-act="jpg"]').addEventListener('click', () => save('jpg'));
  showFor(); edgeVal();
}
