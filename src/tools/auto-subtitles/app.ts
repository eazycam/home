// Auto Subtitles: Whisper runs in a worker in the browser and writes timed captions as it listens. Edit any line, then
// download SRT / VTT / text, or a copy of the video with the captions burned in (re-encoded with WebCodecs via mediabunny).
// Nothing is uploaded; the speech model downloads once from Hugging Face and is cached by the browser.
import { recordUse } from '../shared/trial';
import { formatTime } from '../shared/media';
import { cueAt, splitLong, toSrt, toVtt, type Cue } from './captions';

type Style = 'box' | 'outline' | 'yellow';
const LANGS: [string, string, string | undefined][] = [['auto', 'Detect automatically', undefined], ['en', 'English', 'english'], ['hi', 'Hindi (देवनागरी)', 'hindi'], ['hinglish', 'Hinglish (Roman letters)', 'english']];
const MODELS = { accurate: 'whisper-base', fast: 'whisper-tiny' } as const;

/** Draw one caption onto a frame, wrapped to the width, in the chosen style. Shared by the preview and the burn-in. */
function drawCaption(g: CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D, text: string | undefined, W: number, H: number, style: Style, middle: boolean, big: boolean) {
  if (!text) return;
  const size = Math.round(Math.min(W, H) * (big ? 0.075 : 0.055)), lh = size * 1.25, maxW = W * 0.86;
  g.font = `700 ${size}px Inter, system-ui, -apple-system, "Segoe UI", sans-serif`;
  g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineJoin = 'round';
  const lines: string[] = [];
  let line = '';
  for (const w of text.split(/\s+/)) { if (line && g.measureText(`${line} ${w}`).width > maxW) { lines.push(line); line = w; } else line = line ? `${line} ${w}` : w; }
  if (line) lines.push(line);
  const cy = middle ? H * 0.64 : H * 0.88 - (lines.length - 1) * lh;
  lines.forEach((l, i) => {
    const y = cy + i * lh, tw = g.measureText(l).width;
    if (style === 'box') {
      g.fillStyle = 'rgba(0,0,0,.72)'; const px = size * 0.35;
      g.beginPath(); g.roundRect(W / 2 - tw / 2 - px, y - lh / 2, tw + px * 2, lh, size * 0.2); g.fill();
      g.fillStyle = '#fff'; g.fillText(l, W / 2, y);
    } else {
      g.strokeStyle = '#000'; g.lineWidth = size * 0.2; g.strokeText(l, W / 2, y);
      g.fillStyle = style === 'yellow' ? '#FFD400' : '#fff'; g.fillText(l, W / 2, y);
    }
  });
}

export function mount(root: HTMLElement) {
  root.innerHTML = `
  <div class="as tool">
    <div class="tool-panel">
      <label class="tool-field">Spoken language <select name="lang">${LANGS.map(([v, n]) => `<option value="${v}">${n}</option>`).join('')}</select></label>
      <fieldset class="tool-group"><legend>Speech model</legend>
        <div class="seg3 seg-2" role="radiogroup"><label><input type="radio" name="model" value="accurate" checked> Accurate</label><label><input type="radio" name="model" value="fast"> Fast</label></div>
      </fieldset>
      <p class="tool-note as-model-note"></p>
      <label class="check"><input type="checkbox" name="short"> Short lines for Reels and Shorts</label>
      <fieldset class="tool-group"><legend>Caption style</legend>
        <div class="seg3" role="radiogroup"><label><input type="radio" name="style" value="box" checked> Box</label><label><input type="radio" name="style" value="outline"> Outline</label><label><input type="radio" name="style" value="yellow"> Yellow</label></div>
      </fieldset>
      <fieldset class="tool-group"><legend>Position</legend>
        <div class="seg3 seg-2" role="radiogroup"><label><input type="radio" name="pos" value="bottom" checked> Bottom</label><label><input type="radio" name="pos" value="middle"> Middle</label></div>
      </fieldset>
      <p class="tool-note">Runs in your browser. Your video is never uploaded.</p>
    </div>
    <div class="tool-stage">
      <label class="pr-drop as-drop"><input type="file" accept="video/*,audio/*" hidden><b>Drop a video or audio file</b><span>or click to choose one · MP4, MOV, WebM, MP3, WAV or M4A</span></label>
      <div class="as-media" hidden><div class="as-box"><video class="as-video" controls playsinline preload="metadata"></video><canvas class="as-overlay"></canvas></div></div>
      <div class="vc-progress as-progress" hidden><div class="vc-bar"><i></i></div><span class="small as-pct"></span></div>
      <div class="tool-bar">
        <button class="btn btn-primary" data-act="go" type="button" disabled>Make subtitles</button>
        <button class="btn btn-ghost" data-act="new" type="button" hidden>New file</button>
        <span class="small as-status" aria-live="polite"></span>
      </div>
      <div class="as-out" hidden>
        <div class="tool-bar as-dl"><span class="small">Download</span>
          <button class="btn btn-ghost" data-act="srt" type="button">SRT</button>
          <button class="btn btn-ghost" data-act="vtt" type="button">VTT</button>
          <button class="btn btn-ghost" data-act="txt" type="button">Text</button>
          <button class="btn btn-primary" data-act="burn" type="button">Video with captions</button>
        </div>
        <ol class="as-lines"></ol>
      </div>
      <p class="tool-msg" role="status"></p>
    </div>
  </div>`;

  const $ = <T extends Element = HTMLElement>(s: string) => root.querySelector<T>(s)!;
  const msg = (t: string) => ($('.tool-msg').textContent = t), status = (t: string) => ($('.as-status').textContent = t);
  const video = $<HTMLVideoElement>('.as-video'), overlay = $<HTMLCanvasElement>('.as-overlay'), og = overlay.getContext('2d')!;
  const list = $('.as-lines'), bar = $<HTMLElement>('.as-progress .vc-bar i'), pct = $('.as-pct');
  let file: File | null = null, cues: Cue[] = [], raw: Cue[] = [], worker: Worker | null = null, busy = false, url = '';
  const opt = (n: string) => root.querySelector<HTMLInputElement>(`[name="${n}"]:checked`)!.value;
  const shortLines = () => $<HTMLInputElement>('[name="short"]').checked;
  const progress = (p: number | null, text = '') => { $('.as-progress').hidden = p === null; if (p !== null) { bar.style.width = `${(p * 100).toFixed(1)}%`; pct.textContent = text; } };
  const modelNote = () => ($('.as-model-note').textContent = opt('model') === 'fast' ? 'Fast: about 40 MB to download once. Good for clear English speech.' : 'Accurate: about 80 MB to download once. Better with Hindi, accents and noise.');

  // Live preview: the same drawing as the burned-in video.
  const paint = () => {
    const r = overlay.getBoundingClientRect(), dpr = devicePixelRatio || 1;
    if (overlay.width !== Math.round(r.width * dpr)) { overlay.width = Math.round(r.width * dpr); overlay.height = Math.round(r.height * dpr); }
    og.clearRect(0, 0, overlay.width, overlay.height);
    if (!video.videoWidth) return;
    const k = Math.min(overlay.width / video.videoWidth, overlay.height / video.videoHeight), w = video.videoWidth * k, h = video.videoHeight * k;
    og.save(); og.translate((overlay.width - w) / 2, (overlay.height - h) / 2);
    drawCaption(og, cueAt(cues, video.currentTime)?.text, w, h, opt('style') as Style, opt('pos') === 'middle', shortLines());
    og.restore();
  };
  let raf = 0;
  const loop = () => { paint(); raf = video.paused ? 0 : requestAnimationFrame(loop); };
  video.addEventListener('play', () => { if (!raf) loop(); });
  ['seeked', 'loadeddata', 'pause'].forEach(t => video.addEventListener(t, paint));
  addEventListener('resize', paint);

  const render = () => {
    cues = splitLong(raw, shortLines() ? 24 : 42);
    list.innerHTML = cues.map((c, i) => `<li><button type="button" class="as-time" data-i="${i}">${formatTime(c.start)}</button><textarea rows="1" data-i="${i}" aria-label="Caption ${i + 1}">${c.text.replace(/</g, '&lt;')}</textarea></li>`).join('');
    $('.as-out').hidden = !cues.length;
    paint();
  };

  const load = (f: File) => {
    msg('');
    if (!/^(video|audio)\//.test(f.type)) { msg('That file isn’t a video or audio file. Choose an MP4, MOV, WebM, MP3, WAV or M4A.'); return; }
    file = f; raw = []; render();
    URL.revokeObjectURL(url); url = URL.createObjectURL(f); video.src = `${url}#t=0.1`;
    $('.as-drop').hidden = true; $('.as-media').hidden = false; $('[data-act="new"]').hidden = false;
    $<HTMLButtonElement>('[data-act="go"]').disabled = false;
    $('.as-box').classList.toggle('audio', f.type.startsWith('audio/'));
    status('');
  };

  const decode = async (f: File) => {
    const ctx = new AudioContext({ sampleRate: 16000 });
    try {
      const buf = await ctx.decodeAudioData(await f.arrayBuffer());
      const mono = new Float32Array(buf.length);
      for (let c = 0; c < buf.numberOfChannels; c++) { const d = buf.getChannelData(c); for (let i = 0; i < d.length; i++) mono[i] += d[i] / buf.numberOfChannels; }
      return mono;
    } finally { ctx.close(); }
  };

  const go = async () => {
    if (!file || busy) return;
    busy = true; msg(''); raw = []; render();
    const lock = (on: boolean) => root.querySelectorAll<HTMLInputElement>('.tool-panel input, .tool-panel select, [data-act="go"]').forEach(el => (el.disabled = on));
    lock(true);
    status('Reading the sound…'); progress(0, '');
    let audio: Float32Array;
    try { audio = await decode(file); }
    catch { busy = false; lock(false); progress(null); status(''); msg('The sound in this file couldn’t be read. Try an MP4, WebM, MP3 or WAV file.'); return; }
    if (!audio.length) { busy = false; lock(false); progress(null); status(''); msg('This file has no sound to turn into subtitles.'); return; }
    worker ||= new Worker(new URL('./worker.ts', import.meta.url), { type: 'module' });
    const lang = LANGS.find(l => l[0] === $<HTMLSelectElement>('[name="lang"]').value)![2];
    const t0 = performance.now();
    await new Promise<void>(resolve => {
      worker!.onmessage = (e: MessageEvent) => {
        const d = e.data;
        if (d.type === 'load') { status('Downloading the speech model (only the first time)…'); progress(d.loaded / d.total, `${(d.loaded / 1048576).toFixed(0)} of ${(d.total / 1048576).toFixed(0)} MB`); }
        else if (d.type === 'ready') { status('Listening and writing subtitles…'); progress(0.02, 'Starting…'); }
        else if (d.type === 'cues') {
          raw.push(...d.cues); render();
          const left = ((performance.now() - t0) / d.done) * (1 - d.done) / 1000;
          progress(d.done, `${Math.round(d.done * 100)}%${d.done < 1 && left > 2 ? ` · about ${left < 60 ? `${Math.ceil(left)} s` : `${Math.ceil(left / 60)} min`} left` : ''}`);
        }
        else if (d.type === 'done') { status(raw.length ? 'Done' : ''); if (!raw.length) msg('No speech was found in this file.'); else recordUse('auto-subtitles'); resolve(); }
        else if (d.type === 'error') { status(''); msg('The speech model couldn’t run. Check your connection and try again, or choose Fast.'); resolve(); }
      };
      worker!.postMessage({ audio, model: MODELS[opt('model') as keyof typeof MODELS], language: lang }, [audio.buffer]);
    });
    busy = false; lock(false); progress(null);
  };

  const save = (blob: Blob, ext: string) => {
    const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = `${file!.name.replace(/\.[^.]+$/, '')}${ext}`;
    document.body.append(a); a.click(); a.remove();
  };

  // Burn the captions into a new MP4.
  const burn = async () => {
    if (!file || busy || !cues.length) return;
    if (file.type.startsWith('audio/')) { msg('This is an audio file, so there’s no picture to put captions on. Download SRT or VTT instead.'); return; }
    if (typeof VideoEncoder === 'undefined') { msg('Your browser can’t make videos here. Use Chrome, Edge, or Safari 17 or newer.'); return; }
    busy = true; msg(''); status('Making your video…'); progress(0, '0%');
    const btn = $<HTMLButtonElement>('[data-act="burn"]'); btn.disabled = true;
    try {
      const mbx = await import('mediabunny');
      const input = new mbx.Input({ source: new mbx.BlobSource(file), formats: mbx.ALL_FORMATS });
      const vt = (await input.getPrimaryVideoTrack())!;
      const k = Math.min(1, 1080 / Math.min(vt.displayWidth, vt.displayHeight));
      const W = Math.round((vt.displayWidth * k) / 2) * 2, H = Math.round((vt.displayHeight * k) / 2) * 2;
      const canvas = new OffscreenCanvas(W, H), g = canvas.getContext('2d')!;
      const style = opt('style') as Style, middle = opt('pos') === 'middle', big = shortLines(), snapshot = cues.map(c => ({ ...c }));
      const output = new mbx.Output({ format: new mbx.Mp4OutputFormat({ fastStart: 'in-memory' }), target: new mbx.BufferTarget() });
      const avc = await mbx.canEncodeVideo('avc', { width: W, height: H }).catch(() => false);
      const conv = await mbx.Conversion.init({
        input, output,
        video: {
          ...(avc ? { codec: 'avc' as const } : {}), bitrate: mbx.QUALITY_HIGH, processedWidth: W, processedHeight: H,
          process: sample => { g.clearRect(0, 0, W, H); sample.draw(g, 0, 0, W, H); drawCaption(g, cueAt(snapshot, sample.timestamp)?.text, W, H, style, middle, big); return canvas; },
        },
      });
      if (!conv.isValid) throw new Error('invalid');
      conv.onProgress = p => progress(p, `${Math.round(p * 100)}%`);
      await conv.execute();
      save(new Blob([output.target.buffer!], { type: 'video/mp4' }), '-subtitled.mp4');
      status('Done');
    } catch { status(''); msg('The video couldn’t be made in your browser. Download SRT instead and add it in your editor.'); }
    busy = false; btn.disabled = false; progress(null);
  };

  list.addEventListener('input', e => {
    const t = e.target as HTMLTextAreaElement; if (t.dataset.i == null) return;
    cues[+t.dataset.i].text = t.value; raw = cues.map(c => ({ ...c })); paint();
  });
  list.addEventListener('click', e => { const b = (e.target as HTMLElement).closest<HTMLButtonElement>('.as-time'); if (b) { video.currentTime = cues[+b.dataset.i!].start + 0.01; video.play().catch(() => {}); } });
  $('[name="short"]').addEventListener('change', render);
  root.querySelectorAll('[name="style"], [name="pos"]').forEach(el => el.addEventListener('change', paint));
  root.querySelectorAll('[name="model"]').forEach(el => el.addEventListener('change', modelNote));
  const input = $<HTMLInputElement>('.as-drop input'), drop = $('.as-drop');
  input.addEventListener('change', () => input.files?.[0] && load(input.files[0]));
  ['dragenter', 'dragover'].forEach(t => drop.addEventListener(t, e => { e.preventDefault(); drop.classList.add('over'); }));
  ['dragleave', 'drop'].forEach(t => drop.addEventListener(t, e => { e.preventDefault(); drop.classList.remove('over'); }));
  drop.addEventListener('drop', e => { const f = (e as DragEvent).dataTransfer?.files[0]; if (f) load(f); });
  $('[data-act="go"]').addEventListener('click', go);
  $('[data-act="srt"]').addEventListener('click', () => save(new Blob([toSrt(cues)], { type: 'application/x-subrip' }), '.srt'));
  $('[data-act="vtt"]').addEventListener('click', () => save(new Blob([toVtt(cues)], { type: 'text/vtt' }), '.vtt'));
  $('[data-act="txt"]').addEventListener('click', () => save(new Blob([cues.map(c => c.text).join('\n')], { type: 'text/plain' }), '.txt'));
  $('[data-act="burn"]').addEventListener('click', burn);
  $('[data-act="new"]').addEventListener('click', () => {
    if (busy) return;
    file = null; raw = []; render(); video.removeAttribute('src'); video.load(); input.value = '';
    $('.as-drop').hidden = false; $('.as-media').hidden = true; $('[data-act="new"]').hidden = true; $<HTMLButtonElement>('[data-act="go"]').disabled = true; status(''); msg('');
  });
  modelNote();
}
