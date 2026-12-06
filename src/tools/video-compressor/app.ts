// Video Compressor: re-encodes a video to a smaller MP4 with the browser's own (often hardware) video encoder, through
// mediabunny and WebCodecs. Nothing is uploaded. "Fit a file size" works out the bitrate from the length of the video and
// re-tries once, a little lower, if the encoder overshoots.
import { recordUse } from '../shared/trial';
import { formatTime } from '../shared/media';

type Preset = 'balanced' | 'small' | 'size';
const PRESETS: Record<Exclude<Preset, 'size'>, { cap: number; bpp: number; share: number; audio: number }> = {
  balanced: { cap: 1080, bpp: 0.08, share: 0.45, audio: 96_000 },    // looks the same on a phone, usually 60–80% smaller
  small: { cap: 720, bpp: 0.045, share: 0.25, audio: 64_000 },       // for sending quickly; softer picture
};
const TARGETS: [string, number][] = [['Discord', 10], ['WhatsApp', 16], ['Email', 25]];
const mb = (n: number) => `${(n / 1048576).toFixed(n < 10 * 1048576 ? 1 : 0)} MB`;
const even = (n: number) => Math.max(2, Math.round(n / 2) * 2);

export function mount(root: HTMLElement) {
  root.innerHTML = `
  <div class="vc tool">
    <div class="tool-panel">
      <fieldset class="tool-group"><legend>How small</legend>
        <div class="vc-presets" role="radiogroup">
          <label class="vc-preset"><input type="radio" name="preset" value="balanced" checked><b>Balanced</b><span>Looks the same, much smaller file</span></label>
          <label class="vc-preset"><input type="radio" name="preset" value="small"><b>Smallest</b><span>720p, quickest to send</span></label>
          <label class="vc-preset"><input type="radio" name="preset" value="size"><b>Fit a file size</b><span>Stay under an app’s limit</span></label>
        </div>
      </fieldset>
      <div class="vc-size" hidden>
        <div class="vc-chips">${TARGETS.map(([n, v]) => `<button class="chip-btn" type="button" data-mb="${v}">${n} · ${v} MB</button>`).join('')}</div>
        <label class="tool-field">Maximum size (MB)<input type="number" name="mb" min="0.2" step="0.1" value="10" inputmode="decimal"></label>
      </div>
      <label class="tool-field">Resolution <select name="res"><option value="">Automatic</option><option value="0">Keep original</option><option value="1080">1080p</option><option value="720">720p</option><option value="480">480p</option></select></label>
      <label class="check"><input type="checkbox" name="mute"> Remove sound</label>
      <p class="tool-note">Runs in your browser with your computer’s video encoder. Your video is never uploaded. Saves as MP4, which plays everywhere.</p>
    </div>
    <div class="tool-stage">
      <label class="pr-drop vc-drop"><input type="file" accept="video/*,.mkv,.mov" hidden><b>Drop a video here</b><span>or click to choose one · MP4, MOV, WebM or MKV</span></label>
      <div class="vc-file" hidden>
        <video class="vc-video" controls playsinline muted preload="metadata"></video>
        <p class="vc-info small"></p>
      </div>
      <div class="vc-progress" hidden><div class="vc-bar"><i></i></div><span class="small vc-pct"></span></div>
      <p class="vc-result" hidden></p>
      <div class="tool-bar">
        <button class="btn btn-primary" data-act="go" type="button" disabled>Compress video</button>
        <button class="btn btn-ghost" data-act="cancel" type="button" hidden>Cancel</button>
        <button class="btn btn-primary" data-act="save" type="button" hidden>Download MP4</button>
        <button class="btn btn-ghost" data-act="new" type="button" hidden>New video</button>
        <span class="small vc-status" aria-live="polite"></span>
      </div>
      <p class="tool-msg" role="status"></p>
    </div>
  </div>`;

  const $ = <T extends Element = HTMLElement>(s: string) => root.querySelector<T>(s)!;
  const msg = (t: string) => ($('.tool-msg').textContent = t), status = (t: string) => ($('.vc-status').textContent = t);
  const video = $<HTMLVideoElement>('.vc-video');
  let file: File | null = null, info: { duration: number; w: number; h: number; fps: number; audio: boolean } | null = null;
  let result: Blob | null = null, running: { cancel: () => Promise<void> } | null = null, cancelled = false, url = '';
  const preset = () => (root.querySelector<HTMLInputElement>('[name="preset"]:checked')!.value as Preset);
  const show = (sel: string, on: boolean) => ($(sel).hidden = !on);

  const reset = () => {
    result = null; show('.vc-result', false); show('[data-act="save"]', false); show('.vc-progress', false); status('');
    $<HTMLButtonElement>('[data-act="go"]').hidden = false; $('[data-act="go"]').classList.replace('btn-ghost', 'btn-primary');
  };

  const load = async (f: File) => {
    msg(''); reset();
    if (!f.type.startsWith('video/') && !/\.(mkv|mov|mp4|webm|m4v)$/i.test(f.name)) { msg('That file isn’t a video. Choose an MP4, MOV, WebM or MKV file.'); return; }
    if (typeof VideoEncoder === 'undefined') { msg('Your browser can’t compress video here. Use Chrome, Edge, or Safari 17 or newer.'); return; }
    status('Reading the video…');
    try {
      const { Input, ALL_FORMATS, BlobSource } = await import('mediabunny');
      const input = new Input({ source: new BlobSource(f), formats: ALL_FORMATS });
      const vt = await input.getPrimaryVideoTrack();
      if (!vt) throw new Error('no video');
      const stats = await vt.computePacketStats(100).catch(() => null);
      info = { duration: await input.computeDuration(), w: vt.displayWidth, h: vt.displayHeight, fps: stats?.averagePacketRate || 30, audio: !!(await input.getPrimaryAudioTrack()) };
    } catch { status(''); msg('This video couldn’t be read. Try an MP4, MOV, WebM or MKV file.'); return; }
    file = f;
    URL.revokeObjectURL(url); url = URL.createObjectURL(f); video.src = `${url}#t=0.1`;
    $('.vc-info').textContent = `${f.name} · ${mb(f.size)} · ${formatTime(info.duration).replace(/^0(\d:)/, '$1')} · ${info.w}×${info.h}`;
    show('.vc-drop', false); show('.vc-file', true); show('[data-act="new"]', true);
    $<HTMLButtonElement>('[data-act="go"]').disabled = false;
    status('');
  };

  // Work out the output size and bitrates for the chosen preset.
  const plan = (squeeze = 1) => {
    const p = preset(), res = $<HTMLSelectElement>('[name="res"]').value, mute = $<HTMLInputElement>('[name="mute"]').checked || !info!.audio;
    const cap = res === '' ? (p === 'size' ? 1080 : PRESETS[p].cap) : +res || Infinity;
    const short = Math.min(info!.w, info!.h), k = Math.min(1, cap / short);
    const w = even(info!.w * k), h = even(info!.h * k), fps = Math.min(info!.fps, p === 'small' ? 30 : 60);
    const audio = mute ? 0 : p === 'size' ? 64_000 : PRESETS[p].audio;
    let videoBps: number;
    if (p === 'size') {
      const limit = Math.max(0.2, +$<HTMLInputElement>('[name="mb"]').value || 10) * 1048576;
      videoBps = (limit * 8 * 0.9 * squeeze) / info!.duration - audio;   // 10% room for the container and encoder overshoot
    } else {
      const origVideo = (file!.size * 8) / info!.duration - (info!.audio ? 128_000 : 0);
      videoBps = Math.min(origVideo * PRESETS[p].share, w * h * fps * PRESETS[p].bpp) * squeeze;
    }
    return { w, h, fps, audio, mute, videoBps: Math.max(150_000, Math.round(videoBps)), limit: p === 'size' ? Math.max(0.2, +$<HTMLInputElement>('[name="mb"]').value || 10) * 1048576 : 0 };
  };

  const encode = async (o: ReturnType<typeof plan>, onPct: (p: number) => void) => {
    const mbx = await import('mediabunny');
    const input = new mbx.Input({ source: new mbx.BlobSource(file!), formats: mbx.ALL_FORMATS });
    const output = new mbx.Output({ format: new mbx.Mp4OutputFormat({ fastStart: 'in-memory' }), target: new mbx.BufferTarget() });
    const avc = await mbx.canEncodeVideo('avc', { width: o.w, height: o.h, bitrate: o.videoBps }).catch(() => false);
    const conv = await mbx.Conversion.init({
      input, output,
      video: { width: o.w, height: o.h, fit: 'contain', frameRate: o.fps, bitrate: o.videoBps, forceTranscode: true, ...(avc ? { codec: 'avc' as const } : {}) },
      audio: o.mute ? { discard: true } : { bitrate: o.audio, forceTranscode: true },
    });
    if (!conv.isValid) throw new Error('invalid');
    conv.onProgress = p => onPct(p);
    running = conv;
    await conv.execute();
    running = null;
    return new Blob([output.target.buffer!], { type: 'video/mp4' });
  };

  const go = async () => {
    if (!file || !info) return;
    msg(''); cancelled = false; result = null;
    show('.vc-result', false); show('[data-act="save"]', false); show('[data-act="go"]', false); show('[data-act="cancel"]', true); show('.vc-progress', true);
    root.querySelectorAll<HTMLInputElement>('.tool-panel input, .tool-panel select, .tool-panel button').forEach(el => (el.disabled = true));
    const bar = $<HTMLElement>('.vc-bar i'), pct = $('.vc-pct'), t0 = performance.now();
    const onPct = (p: number) => {
      bar.style.width = `${(p * 100).toFixed(1)}%`;
      const left = p > 0.03 ? ((performance.now() - t0) / p) * (1 - p) / 1000 : 0;
      pct.textContent = `${Math.round(p * 100)}%${left > 1 ? ` · about ${left < 60 ? `${Math.ceil(left)} s` : `${Math.ceil(left / 60)} min`} left` : ''}`;
    };
    status('Compressing…');
    try {
      let o = plan(), blob = await encode(o, onPct);
      if (o.limit && blob.size > o.limit && !cancelled) {   // the encoder overshot: go again a bit lower
        status('Squeezing a little more…'); onPct(0);
        o = plan((o.limit / blob.size) * 0.9); blob = await encode(o, onPct);
      }
      result = blob;
      const saved = 1 - blob.size / file.size;
      $('.vc-result').innerHTML = saved > 0.01
        ? `<b>${mb(file.size)} → ${mb(blob.size)}</b> · ${Math.round(saved * 100)}% smaller · ${o.w}×${o.h}`
        : `<b>${mb(blob.size)}</b> · This video was already well compressed, so it couldn’t get much smaller.`;
      if (o.limit && blob.size > o.limit) $('.vc-result').insertAdjacentHTML('beforeend', ' · Still above your limit: try a lower resolution or remove the sound.');
      URL.revokeObjectURL(url); url = URL.createObjectURL(blob); video.src = `${url}#t=0.1`;
      show('.vc-result', true); show('[data-act="save"]', true); status('Done'); $('[data-act="go"]').classList.replace('btn-primary', 'btn-ghost');
      recordUse('video-compressor');
    } catch {
      status('');
      if (!cancelled) msg('This video couldn’t be compressed in your browser. Try Chrome or Edge, or a shorter clip.');
    } finally {
      running = null; show('[data-act="cancel"]', false); show('.vc-progress', false); show('[data-act="go"]', true);
      root.querySelectorAll<HTMLInputElement>('.tool-panel input, .tool-panel select, .tool-panel button').forEach(el => (el.disabled = false));
    }
  };

  const input = $<HTMLInputElement>('.vc-drop input'), drop = $('.vc-drop');
  input.addEventListener('change', () => input.files?.[0] && load(input.files[0]));
  ['dragenter', 'dragover'].forEach(t => drop.addEventListener(t, e => { e.preventDefault(); drop.classList.add('over'); }));
  ['dragleave', 'drop'].forEach(t => drop.addEventListener(t, e => { e.preventDefault(); drop.classList.remove('over'); }));
  drop.addEventListener('drop', e => { const f = (e as DragEvent).dataTransfer?.files[0]; if (f) load(f); });
  root.querySelectorAll<HTMLInputElement>('[name="preset"]').forEach(r => r.addEventListener('change', () => { show('.vc-size', preset() === 'size'); reset(); }));
  root.querySelectorAll<HTMLButtonElement>('[data-mb]').forEach(b => b.addEventListener('click', () => { $<HTMLInputElement>('[name="mb"]').value = b.dataset.mb!; reset(); }));
  root.querySelectorAll('.tool-panel input, .tool-panel select').forEach(el => el.addEventListener('change', () => result && reset()));
  $('[data-act="go"]').addEventListener('click', go);
  $('[data-act="cancel"]').addEventListener('click', () => { cancelled = true; running?.cancel(); status('Cancelled'); });
  $('[data-act="save"]').addEventListener('click', () => {
    if (!result || !file) return;
    const a = document.createElement('a'); a.href = URL.createObjectURL(result); a.download = `${file.name.replace(/\.[^.]+$/, '')}-compressed.mp4`;
    document.body.append(a); a.click(); a.remove();
  });
  $('[data-act="new"]').addEventListener('click', () => {
    running?.cancel(); file = null; info = null; video.removeAttribute('src'); video.load(); input.value = '';
    reset(); show('.vc-file', false); show('.vc-drop', true); show('[data-act="new"]', false); $<HTMLButtonElement>('[data-act="go"]').disabled = true; msg('');
  });
  addEventListener('beforeunload', e => { if (running) e.preventDefault(); });
}
