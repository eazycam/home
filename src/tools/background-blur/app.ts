// Background Blur & Replace. Google's MediaPipe selfie segmenter finds you in each camera frame (in the browser), then the
// background is blurred, replaced with an image or a colour. Record it, take a snapshot, or pop it out to share.
// The model and its engine load from public CDNs the first time; your video never leaves the device.
import { recordUse } from '../shared/trial';
import { describeMediaError, downloadName, formatTime, pickRecorderType } from '../shared/media';
import { listCameras } from '../shared/warp';

const MP_VERSION = '0.10.22-rc.20250304';   // fallback engine version if the bundled one can't be resolved
const MODEL = 'https://storage.googleapis.com/mediapipe-models/image_segmenter/selfie_segmenter/float16/latest/selfie_segmenter.tflite';
type Mode = 'none' | 'blur' | 'image' | 'colour';
const IMAGES = [{ name: 'Living room', src: '/img/room.jpg' }, { name: 'Green glow', grad: ['#1EA73F', '#0B3A1C'] }, { name: 'Dusk', grad: ['#F59E0B', '#7C3AED'] }, { name: 'Studio grey', grad: ['#E6EAE7', '#9AA4A0'] }];

export function mount(root: HTMLElement) {
  root.innerHTML = `
  <div class="bb tool">
    <div class="tool-panel">
      <label class="tool-field">Camera <select name="cam"><option value="">Default camera</option></select></label>
      <fieldset class="tool-group"><legend>Background</legend>
        <div class="seg2x2" role="radiogroup">${([['none', 'Off'], ['blur', 'Blur'], ['image', 'Image'], ['colour', 'Colour']] as const).map(([v, n]) => `<label><input type="radio" name="mode" value="${v}" ${v === 'blur' ? 'checked' : ''}> ${n}</label>`).join('')}</div>
      </fieldset>
      <div class="bb-opt" data-for="blur"><label class="tool-field">Blur strength <span class="tp-val" data-v="blur"></span><input type="range" name="blur" min="4" max="40" value="16"></label></div>
      <div class="bb-opt" data-for="image">
        <div class="bb-imgs">${IMAGES.map((im, i) => `<button type="button" class="bb-img" data-i="${i}" title="${im.name}" style="background:${im.src ? `url(${im.src}) center/cover` : `linear-gradient(135deg, ${im.grad![0]}, ${im.grad![1]})`}"></button>`).join('')}</div>
        <label class="tool-field">Or use your own<input type="file" accept="image/*" name="upload"></label>
      </div>
      <div class="bb-opt" data-for="colour"><label class="tool-field">Colour<input type="color" name="bgcolor" value="#1EA73F"></label></div>
      <label class="tool-field">Edge softness <span class="tp-val" data-v="edge"></span><input type="range" name="edge" min="0" max="8" value="3"></label>
      <label class="check"><input type="checkbox" name="mirror" checked> Mirror (like a selfie)</label>
      <p class="tool-note">Zoom, Meet and Teams can’t pick a web page as a camera. Record here, or pop the result out and share that window. Tip: Eazycam on your phone gives the model a sharper picture to work with.</p>
    </div>
    <div class="tool-stage">
      <div class="bb-view"><canvas class="bb-out"></canvas><div class="bb-empty"><b>Camera is off</b><span>Press Start camera. The first time, the person model downloads (a few seconds).</span></div></div>
      <div class="tool-bar">
        <button class="btn btn-primary" data-act="start" type="button">Start camera</button>
        <button class="btn btn-ghost" data-act="snap" type="button">Snapshot</button>
        <button class="btn btn-ghost" data-act="rec" type="button">Record</button>
        <button class="btn btn-ghost" data-act="pop" type="button">Pop out</button>
        <span class="sr-timer bb-timer" hidden>00:00</span>
        <a class="btn btn-primary bb-dl" hidden>Download</a>
        <span class="small bb-status" aria-live="polite"></span>
      </div>
      <p class="tool-msg" role="status"></p>
    </div>
  </div>`;

  const $ = <T extends Element = HTMLElement>(s: string) => root.querySelector<T>(s)!;
  const out = $<HTMLCanvasElement>('.bb-out'), ctx = out.getContext('2d')!, status = $('.bb-status');
  const msg = (t: string) => ($('.tool-msg').textContent = t);
  const video = document.createElement('video'); video.muted = true; video.playsInline = true;
  const person = document.createElement('canvas'), pctx = person.getContext('2d')!;
  const maskCv = document.createElement('canvas'), mctx = maskCv.getContext('2d')!;
  let segmenter: any = null, stream: MediaStream | null = null, raf = 0, bgImage: CanvasImageSource | null = null, bgGrad: string[] | null = null;
  let mode: Mode = 'blur', lastTs = -1, rec: MediaRecorder | null = null, chunks: Blob[] = [], t0 = 0, tick = 0, ticker: Worker | null = null, counted = false;
  const val = (n: string) => +$<HTMLInputElement>(`[name="${n}"]`).value;

  const showOpts = () => root.querySelectorAll<HTMLElement>('.bb-opt').forEach(o => (o.hidden = o.dataset.for !== mode));
  const vals = () => { $('[data-v="blur"]').textContent = `${val('blur')}px`; $('[data-v="edge"]').textContent = String(val('edge')); };

  const loadModel = async () => {
    if (segmenter) return segmenter;
    status.textContent = 'Loading the person model…';
    const vision = await import('@mediapipe/tasks-vision');
    const version = (vision as any).version || MP_VERSION;
    const files = await vision.FilesetResolver.forVisionTasks(`https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@${version}/wasm`).catch(() => vision.FilesetResolver.forVisionTasks(`https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@${MP_VERSION}/wasm`));
    const make = (delegate: 'GPU' | 'CPU') => vision.ImageSegmenter.createFromOptions(files, { baseOptions: { modelAssetPath: MODEL, delegate }, runningMode: 'VIDEO', outputConfidenceMasks: true, outputCategoryMask: false });
    segmenter = await make('GPU').catch(() => make('CPU'));
    return segmenter;
  };

  // One frame: find the person, draw the background, then the person on top with soft edges.
  const frame = () => {
    if (!stream || !video.videoWidth) return;
    const W = out.width, H = out.height, mirror = $<HTMLInputElement>('[name="mirror"]').checked;
    ctx.save();
    if (mirror) { ctx.translate(W, 0); ctx.scale(-1, 1); }
    if (mode === 'none' || !segmenter) { ctx.drawImage(video, 0, 0, W, H); ctx.restore(); return; }
    const now = performance.now(); if (now <= lastTs) { ctx.restore(); return; } lastTs = now;
    const res = segmenter.segmentForVideo(video, now);
    const mask = res.confidenceMasks?.[0];
    if (mask) {
      const mw = mask.width, mh = mask.height, f = mask.getAsFloat32Array();
      if (maskCv.width !== mw || maskCv.height !== mh) { maskCv.width = mw; maskCv.height = mh; }
      const img = mctx.createImageData(mw, mh), d = img.data;
      for (let i = 0, j = 3; i < f.length; i++, j += 4) d[j] = f[i] * 255;
      mctx.putImageData(img, 0, 0);
      mask.close();
    }
    res.close?.();
    // Background
    if (mode === 'blur') { ctx.filter = `blur(${val('blur')}px)`; ctx.drawImage(video, -20, -20, W + 40, H + 40); ctx.filter = 'none'; }
    else if (mode === 'colour') { ctx.fillStyle = $<HTMLInputElement>('[name="bgcolor"]').value; ctx.fillRect(0, 0, W, H); }
    else if (bgGrad) { const g = ctx.createLinearGradient(0, 0, W, H); g.addColorStop(0, bgGrad[0]); g.addColorStop(1, bgGrad[1]); ctx.fillStyle = g; ctx.fillRect(0, 0, W, H); }
    else if (bgImage) {
      const iw = (bgImage as HTMLImageElement).width, ih = (bgImage as HTMLImageElement).height, k = Math.max(W / iw, H / ih);
      // Undo the mirror for the background image so its text/logos read correctly.
      if (mirror) { ctx.restore(); ctx.save(); }
      ctx.drawImage(bgImage, (W - iw * k) / 2, (H - ih * k) / 2, iw * k, ih * k);
      if (mirror) { ctx.translate(W, 0); ctx.scale(-1, 1); }
    }
    // Person with soft mask edges
    pctx.globalCompositeOperation = 'source-over'; pctx.clearRect(0, 0, W, H); pctx.drawImage(video, 0, 0, W, H);
    pctx.globalCompositeOperation = 'destination-in'; pctx.filter = `blur(${val('edge')}px)`; pctx.drawImage(maskCv, 0, 0, W, H); pctx.filter = 'none';
    ctx.drawImage(person, 0, 0);
    ctx.restore();
  };
  const loop = () => { if (!ticker) frame(); raf = requestAnimationFrame(loop); };

  const start = async () => {
    msg('');
    stream?.getTracks().forEach(t => t.stop());
    const id = $<HTMLSelectElement>('[name="cam"]').value;
    try { stream = await navigator.mediaDevices.getUserMedia({ audio: false, video: { deviceId: id ? { exact: id } : undefined, width: { ideal: 1280 }, height: { ideal: 720 } } }); }
    catch (e) { msg(describeMediaError(e)); return; }
    video.srcObject = stream; await video.play();
    const scale = Math.min(1, 1280 / video.videoWidth);
    out.width = person.width = Math.round(video.videoWidth * scale); out.height = person.height = Math.round(video.videoHeight * scale);
    $('.bb-empty').hidden = true; $('[data-act="start"]').textContent = 'Restart camera';
    const sel = $<HTMLSelectElement>('[name="cam"]'), keep = sel.value;
    sel.innerHTML = '<option value="">Default camera</option>' + (await listCameras()).map(c => `<option value="${c.id}">${c.label}</option>`).join(''); sel.value = keep;
    cancelAnimationFrame(raf); loop();
    try { await loadModel(); status.textContent = 'Ready'; }
    catch { status.textContent = ''; msg('The person model couldn’t load. Check your connection and try again. Your camera still works with background Off.'); }
    if (!counted) { recordUse('background-blur'); counted = true; }
  };

  // Controls
  root.querySelectorAll<HTMLInputElement>('[name="mode"]').forEach(r => r.addEventListener('change', () => { mode = r.value as Mode; showOpts(); }));
  ['blur', 'edge'].forEach(n => $(`[name="${n}"]`).addEventListener('input', vals));
  root.querySelectorAll<HTMLElement>('.bb-img').forEach(b => b.addEventListener('click', () => {
    const im = IMAGES[+b.dataset.i!]; root.querySelectorAll('.bb-img').forEach(x => x.classList.toggle('on', x === b));
    if (im.grad) { bgGrad = im.grad; bgImage = null; } else { bgGrad = null; const i = new Image(); i.onload = () => (bgImage = i); i.src = im.src!; }
  }));
  $<HTMLInputElement>('[name="upload"]').addEventListener('change', e => {
    const f = (e.target as HTMLInputElement).files?.[0]; if (!f) return;
    const i = new Image(); i.onload = () => { bgImage = i; bgGrad = null; root.querySelectorAll('.bb-img').forEach(x => x.classList.remove('on')); }; i.src = URL.createObjectURL(f);
  });
  $<HTMLSelectElement>('[name="cam"]').addEventListener('change', () => { if (stream) start(); });
  $('[data-act="start"]').addEventListener('click', start);
  $('[data-act="snap"]').addEventListener('click', () => {
    if (!stream) { msg('Start the camera first.'); return; }
    out.toBlob(b => { if (!b) return; const a = document.createElement('a'); a.href = URL.createObjectURL(b); a.download = `background-${Date.now()}.png`; document.body.append(a); a.click(); a.remove(); }, 'image/png');
  });
  $('[data-act="rec"]').addEventListener('click', async () => {
    if (rec) { rec.stop(); return; }
    if (!stream) { msg('Start the camera first.'); return; }
    const tracks = [...out.captureStream(30).getVideoTracks()];
    try { tracks.push(...(await navigator.mediaDevices.getUserMedia({ audio: true })).getAudioTracks()); } catch { /* without sound */ }
    // Keep frames coming even if this tab goes to the background.
    ticker = new Worker(URL.createObjectURL(new Blob(['setInterval(() => postMessage(0), 1000 / 30)'], { type: 'text/javascript' })));
    ticker.onmessage = frame;
    const type = pickRecorderType();
    rec = new MediaRecorder(new MediaStream(tracks), type ? { mimeType: type } : undefined); chunks = [];
    rec.ondataavailable = e => e.data.size && chunks.push(e.data);
    rec.onstop = () => {
      ticker?.terminate(); ticker = null; tracks.forEach(t => t.kind === 'audio' && t.stop());
      const blob = new Blob(chunks, { type: rec!.mimeType }), a = $<HTMLAnchorElement>('.bb-dl');
      a.href = URL.createObjectURL(blob); a.download = downloadName('background-video', rec!.mimeType); a.textContent = `Download video · ${(blob.size / 1048576).toFixed(1)} MB`; a.hidden = false;
      rec = null; clearInterval(tick); $('.bb-timer').hidden = true; $('[data-act="rec"]').textContent = 'Record';
    };
    rec.start(1000); t0 = performance.now(); $('.bb-timer').hidden = false; $('.bb-dl').hidden = true; $('[data-act="rec"]').textContent = 'Stop recording';
    tick = window.setInterval(() => ($('.bb-timer').textContent = formatTime((performance.now() - t0) / 1000)), 500);
  });
  // Pop out: a small always-available window showing the result, to share in a call or capture in OBS.
  $('[data-act="pop"]').addEventListener('click', async () => {
    if (!stream) { msg('Start the camera first.'); return; }
    const v = document.createElement('video'); v.muted = true; v.playsInline = true; v.srcObject = out.captureStream(30); await v.play();
    try { await (v as any).requestPictureInPicture(); } catch { msg('Your browser doesn’t support pop-out video. Use Full screen and share the tab instead.'); }
  });

  showOpts(); vals();
  (root.querySelector('.bb-img[data-i="0"]') as HTMLElement)?.click();
}
