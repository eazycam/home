// Voice Enhancer: removes steady background noise with a speech-denoising model (RNNoise, or GTCRN for "Strong") running
// as an AudioWorklet, shapes the voice with EQ and gentle compression, then levels the loudness. Everything renders offline
// in the browser. Videos keep their original picture (copied untouched) with the new sound; audio comes back as WAV.
import { recordUse } from '../shared/trial';
import { formatTime } from '../shared/media';
import { encodeWav, estimateLag, noiseFloorDb, normalize, peaks, speechLevelDb } from './dsp';
import rnnoiseWorklet from '@sapphi-red/web-noise-suppressor/rnnoiseWorklet.js?url';
import rnnoiseWasm from '@sapphi-red/web-noise-suppressor/rnnoise.wasm?url';
import rnnoiseSimd from '@sapphi-red/web-noise-suppressor/rnnoise_simd.wasm?url';
import gtcrnWorklet from '@sapphi-red/web-noise-suppressor/gtcrnWorklet.js?url';
import gtcrnWasm from '@sapphi-red/web-noise-suppressor/gtcrn.wasm?url';

const RATE = 48000;
const PAD = RATE / 2;   // half a second of faint noise in front, while the denoiser's engine starts
type Denoise = 'off' | 'normal' | 'strong';

export function mount(root: HTMLElement) {
  root.innerHTML = `
  <div class="ve tool">
    <div class="tool-panel">
      <fieldset class="tool-group"><legend>Background noise</legend>
        <div class="seg3" role="radiogroup"><label><input type="radio" name="denoise" value="off"> Keep</label><label><input type="radio" name="denoise" value="normal" checked> Remove</label><label><input type="radio" name="denoise" value="strong"> Strong</label></div>
      </fieldset>
      <p class="tool-note ve-dn-note"></p>
      <label class="check"><input type="checkbox" name="eq" checked> Clearer voice (EQ and compression)</label>
      <label class="check"><input type="checkbox" name="level" checked> Even out loudness</label>
      <p class="tool-note">Runs in your browser. Your recording is never uploaded. Videos keep their picture exactly as it was.</p>
    </div>
    <div class="tool-stage">
      <label class="pr-drop ve-drop"><input type="file" accept="video/*,audio/*" hidden><b>Drop a video or voice recording</b><span>or click to choose one · MP4, MOV, WebM, MP3, WAV or M4A</span></label>
      <div class="ve-file" hidden>
        <p class="ve-name small"></p>
        <div class="ve-wave"><canvas></canvas><i class="ve-head"></i></div>
        <div class="tool-bar ve-play">
          <button class="btn btn-ghost" data-act="play" type="button" disabled>Play</button>
          <div class="seg3 seg-2 ve-ab" role="radiogroup" aria-label="Listen to"><label><input type="radio" name="ab" value="before" checked> Before</label><label><input type="radio" name="ab" value="after" disabled> After</label></div>
          <span class="small ve-time">0:00</span>
        </div>
      </div>
      <p class="ve-stat" hidden></p>
      <div class="vc-progress ve-progress" hidden><div class="vc-bar"><i></i></div></div>
      <div class="tool-bar">
        <button class="btn btn-primary" data-act="go" type="button" disabled>Enhance voice</button>
        <button class="btn btn-primary" data-act="video" type="button" hidden>Download video</button>
        <button class="btn btn-ghost" data-act="wav" type="button" hidden>Download WAV</button>
        <button class="btn btn-ghost" data-act="new" type="button" hidden>New file</button>
        <span class="small ve-status" aria-live="polite"></span>
      </div>
      <p class="tool-msg" role="status"></p>
    </div>
  </div>`;

  const $ = <T extends Element = HTMLElement>(s: string) => root.querySelector<T>(s)!;
  const msg = (t: string) => ($('.tool-msg').textContent = t), status = (t: string) => ($('.ve-status').textContent = t);
  const wave = $<HTMLCanvasElement>('.ve-wave canvas'), wg = wave.getContext('2d')!, head = $<HTMLElement>('.ve-head');
  let file: File | null = null, original: Float32Array | null = null, enhanced: Float32Array | null = null, isVideo = false, busy = false;
  const players: Record<'before' | 'after', HTMLAudioElement | null> = { before: null, after: null };
  const urls: string[] = [];
  const opt = (n: string) => root.querySelector<HTMLInputElement>(`[name="${n}"]:checked`)!.value;
  const ab = () => opt('ab') as 'before' | 'after';
  const dnNote = () => ($('.ve-dn-note').textContent = ({ off: 'Keeps the room sound. Use this if you only want a clearer, louder voice.', normal: 'Removes fans, AC, traffic and hiss. Best for most recordings.', strong: 'A stronger model for loud, busy places. Can sound a little processed on clean recordings.' } as const)[opt('denoise') as Denoise]);

  const draw = () => {
    const r = wave.getBoundingClientRect(), dpr = devicePixelRatio || 1, W = Math.round(r.width * dpr), H = Math.round(r.height * dpr);
    if (!W) return;
    wave.width = W; wave.height = H; wg.clearRect(0, 0, W, H);
    const css = getComputedStyle(root), bars = Math.floor(W / (3 * dpr));
    const paint = (x: Float32Array, color: string) => {
      const p = peaks(x, bars); wg.fillStyle = color;
      p.forEach((v, i) => { const h = Math.max(dpr, v * H * 0.92); wg.fillRect(i * 3 * dpr, (H - h) / 2, 2 * dpr, h); });
    };
    if (original) paint(original, css.getPropertyValue('--line-strong').trim() || '#bbb');
    if (enhanced && ab() === 'after') paint(enhanced, css.getPropertyValue('--green').trim() || '#1EA73F');
  };
  addEventListener('resize', draw);

  const player = () => players[ab()];
  const tick = () => {
    const p = player(); if (!p) return;
    head.style.left = `${(p.currentTime / (p.duration || 1)) * 100}%`;
    $('.ve-time').textContent = formatTime(p.currentTime).replace(/^0(\d:)/, '$1');
    if (!p.paused) requestAnimationFrame(tick);
  };
  const makePlayer = (blob: Blob) => {
    const a = new Audio(), u = URL.createObjectURL(blob); urls.push(u); a.src = u; a.preload = 'auto';
    a.addEventListener('ended', () => ($('[data-act="play"]').textContent = 'Play'));
    return a;
  };
  const stopAll = () => { Object.values(players).forEach(p => p?.pause()); $('[data-act="play"]').textContent = 'Play'; };

  const decode = async (f: File) => {
    const ctx = new AudioContext({ sampleRate: RATE });
    try {
      const buf = await ctx.decodeAudioData(await f.arrayBuffer());
      const mono = new Float32Array(buf.length);
      for (let c = 0; c < buf.numberOfChannels; c++) { const d = buf.getChannelData(c); for (let i = 0; i < d.length; i++) mono[i] += d[i] / buf.numberOfChannels; }
      return mono;
    } finally { ctx.close(); }
  };

  const reset = () => {
    enhanced = null; players.after = null; stopAll();
    $<HTMLInputElement>('[name="ab"][value="before"]').checked = true; $<HTMLInputElement>('[name="ab"][value="after"]').disabled = true;
    ['.ve-stat', '[data-act="video"]', '[data-act="wav"]'].forEach(s => ($(s).hidden = true));
    $('[data-act="go"]').classList.replace('btn-ghost', 'btn-primary');
    status(''); draw();
  };

  const load = async (f: File) => {
    msg('');
    if (!/^(video|audio)\//.test(f.type)) { msg('That file isn’t a video or audio file. Choose an MP4, MOV, WebM, MP3, WAV or M4A.'); return; }
    status('Reading the sound…');
    try { original = await decode(f); } catch { status(''); msg('The sound in this file couldn’t be read. Try an MP4, WebM, MP3 or WAV file.'); return; }
    if (!original.length || speechLevelDb(original, RATE) < -90) { status(''); msg('This file has no sound to enhance.'); original = null; return; }
    file = f; isVideo = f.type.startsWith('video/');
    $('.ve-name').textContent = `${f.name} · ${formatTime(original.length / RATE).replace(/^0(\d:)/, '$1')}`;
    $('.ve-drop').hidden = true; $('.ve-file').hidden = false; $('[data-act="new"]').hidden = false;
    $<HTMLButtonElement>('[data-act="go"]').disabled = false; $<HTMLButtonElement>('[data-act="play"]').disabled = false;
    players.before = makePlayer(encodeWav([original], RATE));
    reset();
  };

  // Offline render: denoiser → high-pass → EQ → compressor. Then loudness levelling.
  // The denoiser worklets load their engine asynchronously and output silence until ready, and an offline render runs far
  // faster than real time, so rendering pauses (suspend) at the start until the denoiser's output turns non-zero. The
  // half-second pad in front is trimmed afterwards, along with the model's own small delay, so lips and voice stay in sync.
  const enhance = async (src: Float32Array) => {
    const denoise = opt('denoise') as Denoise, eq = $<HTMLInputElement>('[name="eq"]').checked;
    const padded = new Float32Array(PAD + src.length);
    for (let i = 0; i < PAD; i++) padded[i] = (Math.random() - 0.5) * 2e-3;
    padded.set(src, PAD);
    const ctx = new OfflineAudioContext(1, padded.length, RATE);
    const buf = ctx.createBuffer(1, padded.length, RATE); buf.copyToChannel(padded, 0);
    const source = ctx.createBufferSource(); source.buffer = buf;
    let node: AudioNode = source, probe: AnalyserNode | null = null;
    const chain = (n: AudioNode) => { node.connect(n); node = n; };
    if (denoise !== 'off') {
      const ns = await import('@sapphi-red/web-noise-suppressor');
      if (denoise === 'normal') {
        const wasmBinary = await ns.loadRnnoise({ url: rnnoiseWasm, simdUrl: rnnoiseSimd });
        await ctx.audioWorklet.addModule(rnnoiseWorklet);
        chain(new ns.RnnoiseWorkletNode(ctx as unknown as AudioContext, { maxChannels: 1, wasmBinary }));
      } else {
        const wasmBinary = await ns.loadGtcrn({ url: gtcrnWasm });
        await ctx.audioWorklet.addModule(gtcrnWorklet);
        chain(new ns.GtcrnWorkletNode(ctx as unknown as AudioContext, { maxChannels: 1, wasmBinary }));
      }
      probe = ctx.createAnalyser(); probe.fftSize = 128; chain(probe);
    }
    if (eq) {
      const f = (type: BiquadFilterType, freq: number, gain = 0, Q = 0.7) => { const b = ctx.createBiquadFilter(); b.type = type; b.frequency.value = freq; b.gain.value = gain; b.Q.value = Q; return b; };
      chain(f('highpass', 80));                // rumble, desk knocks
      chain(f('peaking', 250, -2.5, 1));       // boxy, muddy rooms
      chain(f('peaking', 3500, 3, 0.9));       // presence: words cut through
      chain(f('highshelf', 10000, 1.5));       // air
      const c = ctx.createDynamicsCompressor();
      c.threshold.value = -26; c.ratio.value = 3; c.knee.value = 8; c.attack.value = 0.004; c.release.value = 0.2;
      chain(c);
    }
    node.connect(ctx.destination);
    source.start();
    if (probe) {
      const q = 128 / RATE, look = new Float32Array(probe.fftSize);
      let t = q;
      const check = async () => {
        probe!.getFloatTimeDomainData(look);
        if (look.every(v => v === 0) && t + 2 * q < PAD / RATE) { await new Promise(r => setTimeout(r, 15)); t += q; ctx.suspend(t).then(check); }
        ctx.resume();
      };
      ctx.suspend(t).then(check);
    }
    const all = (await ctx.startRendering()).getChannelData(0);
    const lag = probe ? estimateLag(padded, all, 4800) : 0;
    const out = all.slice(PAD + lag, PAD + lag + src.length);
    const full = new Float32Array(src.length); full.set(out);
    if ($<HTMLInputElement>('[name="level"]').checked) normalize(full, RATE, -18);
    return full;
  };

  const go = async () => {
    if (!original || busy) return;
    busy = true; msg(''); reset(); stopAll();
    const lock = (on: boolean) => root.querySelectorAll<HTMLInputElement>('.tool-panel input, [data-act="go"]').forEach(el => (el.disabled = on));
    lock(true); $('.ve-progress').hidden = false; $('.ve-progress').classList.add('busy');
    status('Cleaning up your voice…');
    try {
      enhanced = await enhance(original);
      const gap = (x: Float32Array) => speechLevelDb(x, RATE) - noiseFloorDb(x, RATE);
      const quieter = Math.max(0, Math.round(gap(enhanced) - gap(original)));
      $('.ve-stat').innerHTML = quieter >= 2 ? `Background noise <b>${quieter} dB quieter</b> compared with your voice.` : opt('denoise') === 'off' ? 'Voice made clearer and evened out. Background sound kept.' : 'Voice cleaned up. There wasn’t much background noise to remove.';
      $('.ve-stat').hidden = false;
      players.after = makePlayer(encodeWav([enhanced], RATE));
      const after = $<HTMLInputElement>('[name="ab"][value="after"]'); after.disabled = false; after.checked = true;
      $('[data-act="video"]').hidden = !isVideo; $('[data-act="wav"]').hidden = false;
      $('[data-act="go"]').classList.replace('btn-primary', 'btn-ghost');
      draw(); status('Done'); recordUse('voice-enhancer');
    } catch { status(''); msg('Your browser couldn’t process this sound. Try Chrome or Edge, or turn off background noise removal.'); }
    busy = false; lock(false); $('.ve-progress').hidden = true;
    if (!enhanced) $<HTMLInputElement>('[name="ab"][value="after"]').disabled = true;
  };

  const save = (blob: Blob, ext: string) => {
    const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = `${file!.name.replace(/\.[^.]+$/, '')}-enhanced${ext}`;
    document.body.append(a); a.click(); a.remove();
  };

  // Same picture, new sound: copy the video packets untouched and encode the enhanced audio.
  const saveVideo = async () => {
    if (!file || !enhanced || busy) return;
    if (typeof AudioEncoder === 'undefined') { msg('Your browser can’t make videos here. Download the WAV and add it in your editor.'); return; }
    busy = true; msg(''); status('Making your video…');
    const btn = $<HTMLButtonElement>('[data-act="video"]'); btn.disabled = true;
    try {
      const mbx = await import('mediabunny');
      const input = new mbx.Input({ source: new mbx.BlobSource(file), formats: mbx.ALL_FORMATS });
      const vt = await input.getPrimaryVideoTrack();
      if (!vt?.codec) throw new Error('no video');
      const codec = await mbx.getFirstEncodableAudioCodec(['aac', 'opus'], { numberOfChannels: 1, sampleRate: RATE, bitrate: 160_000 });
      if (!codec) throw new Error('no audio encoder');
      const output = new mbx.Output({ format: new mbx.Mp4OutputFormat({ fastStart: 'in-memory' }), target: new mbx.BufferTarget() });
      const vSrc = new mbx.EncodedVideoPacketSource(vt.codec), aSrc = new mbx.AudioBufferSource({ codec, bitrate: 160_000 });
      output.addVideoTrack(vSrc, { rotation: vt.rotation }); output.addAudioTrack(aSrc);
      await output.start();
      const cfg = await vt.getDecoderConfig();
      let first = true;
      for await (const pkt of new mbx.EncodedPacketSink(vt).packets()) { await vSrc.add(pkt, first && cfg ? { decoderConfig: cfg } : undefined); first = false; }
      const ab = new AudioBuffer({ length: enhanced.length, numberOfChannels: 1, sampleRate: RATE }); ab.copyToChannel(enhanced as Float32Array<ArrayBuffer>, 0);
      await aSrc.add(ab);
      vSrc.close(); aSrc.close(); await output.finalize();
      save(new Blob([output.target.buffer!], { type: 'video/mp4' }), '.mp4');
      status('Done');
    } catch { status(''); msg('The video couldn’t be made in your browser. Download the WAV and add it to your video in your editor.'); }
    busy = false; btn.disabled = false;
  };

  $('[data-act="play"]').addEventListener('click', () => {
    const p = player(); if (!p) return;
    if (p.paused) { p.play().catch(() => {}); $('[data-act="play"]').textContent = 'Pause'; tick(); } else stopAll();
  });
  root.querySelectorAll<HTMLInputElement>('[name="ab"]').forEach(r => r.addEventListener('change', () => {   // switch at the same moment
    const other = players[r.value === 'after' ? 'before' : 'after'], now = player();
    if (now && other) { const playing = !other.paused; now.currentTime = other.currentTime; other.pause(); if (playing) { now.play().catch(() => {}); tick(); } }
    draw();
  }));
  $('.ve-wave').addEventListener('click', e => {
    const r = wave.getBoundingClientRect(), p = player(); if (!p || !p.duration) return;
    p.currentTime = ((e.clientX - r.left) / r.width) * p.duration; tick();
  });
  root.querySelectorAll('.tool-panel input').forEach(el => el.addEventListener('change', () => { if (enhanced) reset(); }));
  root.querySelectorAll('[name="denoise"]').forEach(el => el.addEventListener('change', dnNote));
  const input = $<HTMLInputElement>('.ve-drop input'), drop = $('.ve-drop');
  input.addEventListener('change', () => input.files?.[0] && load(input.files[0]));
  ['dragenter', 'dragover'].forEach(t => drop.addEventListener(t, e => { e.preventDefault(); drop.classList.add('over'); }));
  ['dragleave', 'drop'].forEach(t => drop.addEventListener(t, e => { e.preventDefault(); drop.classList.remove('over'); }));
  drop.addEventListener('drop', e => { const f = (e as DragEvent).dataTransfer?.files[0]; if (f) load(f); });
  $('[data-act="go"]').addEventListener('click', go);
  $('[data-act="wav"]').addEventListener('click', () => enhanced && save(encodeWav([enhanced], RATE), '.wav'));
  $('[data-act="video"]').addEventListener('click', saveVideo);
  $('[data-act="new"]').addEventListener('click', () => {
    if (busy) return;
    stopAll(); urls.splice(0).forEach(u => URL.revokeObjectURL(u)); file = null; original = null; players.before = null; input.value = '';
    reset(); $('.ve-drop').hidden = false; $('.ve-file').hidden = true; $('[data-act="new"]').hidden = true; $<HTMLButtonElement>('[data-act="go"]').disabled = true; msg('');
  });
  dnNote();
}
