// Screen + Webcam Recorder. Runs entirely in the browser: the screen, camera and mic are combined on a canvas,
// recorded with MediaRecorder, and handed back as a file. Nothing is uploaded.
import { recordUse } from '../shared/trial';
import { pickRecorderType, describeMediaError, formatTime, downloadName } from '../shared/media';

type Corner = 'br' | 'bl' | 'tr' | 'tl';

export function mount(root: HTMLElement) {
  const canScreen = !!navigator.mediaDevices?.getDisplayMedia;
  root.innerHTML = `
  <div class="sr tool">
    <div class="tool-panel">
      <fieldset class="tool-group"><legend>Record</legend>
        <label class="check"><input type="checkbox" name="screen" ${canScreen ? 'checked' : 'disabled'}> Screen</label>
        <label class="check"><input type="checkbox" name="camera" checked> Camera</label>
        <label class="check"><input type="checkbox" name="mic" checked> Microphone</label>
        <label class="check"><input type="checkbox" name="sysaudio" ${canScreen ? 'checked' : 'disabled'}> Sound from my computer</label>
      </fieldset>
      <label class="tool-field">Camera <select name="cam"><option value="">Default camera</option></select></label>
      <div class="tool-row">
        <label class="tool-field">Bubble corner <select name="corner"><option value="br">Bottom right</option><option value="bl">Bottom left</option><option value="tr">Top right</option><option value="tl">Top left</option></select></label>
        <label class="tool-field">Bubble size <select name="size"><option value="0.18">Small</option><option value="0.24" selected>Medium</option><option value="0.32">Large</option></select></label>
      </div>
      ${canScreen ? '' : '<p class="tool-note">Screen recording isn’t available in this browser (phones and tablets can’t share their screen). You can still record your camera.</p>'}
      <p class="tool-note">Tip: pick “Eazycam” as the camera to use your phone.</p>
    </div>
    <div class="tool-stage">
      <div class="sr-view"><canvas class="sr-canvas" aria-label="Recording preview"></canvas><video class="sr-result" controls playsinline hidden></video>
        <div class="sr-empty"><b>Ready to record</b><span>Choose what to record, then press Start. Your browser will ask which screen or window to share.</span></div>
      </div>
      <div class="tool-bar">
        <span class="sr-timer" aria-live="polite" hidden>00:00</span>
        <button class="btn btn-primary" data-act="start" type="button">Start recording</button>
        <button class="btn btn-ghost" data-act="pause" type="button" hidden>Pause</button>
        <button class="btn btn-primary sr-stop" data-act="stop" type="button" hidden>Stop</button>
        <a class="btn btn-primary" data-act="download" hidden>Download</a>
        <button class="btn btn-ghost" data-act="again" type="button" hidden>Record again</button>
      </div>
      <p class="sr-msg tool-msg" role="status"></p>
    </div>
  </div>`;

  const $ = <T extends Element = HTMLElement>(s: string) => root.querySelector<T>(s)!;
  const opt = (n: string) => $<HTMLInputElement>(`[name="${n}"]`);
  const canvas = $<HTMLCanvasElement>('.sr-canvas'), ctx = canvas.getContext('2d')!;
  const result = $<HTMLVideoElement>('.sr-result'), timer = $('.sr-timer'), msg = $('.sr-msg'), empty = $('.sr-empty');
  const btn = (a: string) => $<HTMLElement>(`[data-act="${a}"]`);

  let screen: MediaStream | null = null, cam: MediaStream | null = null, mic: MediaStream | null = null;
  let recorder: MediaRecorder | null = null, audioCtx: AudioContext | null = null, ticker: Worker | null = null;
  let chunks: Blob[] = [], startedAt = 0, pausedFor = 0, pausedAt = 0, url = '';
  const screenVid = document.createElement('video'), camVid = document.createElement('video');
  [screenVid, camVid].forEach(v => { v.muted = true; v.playsInline = true; });

  // Fill the camera list (labels appear once permission is granted).
  const listCams = async () => {
    const sel = $<HTMLSelectElement>('[name="cam"]'), keep = sel.value;
    const devs = (await navigator.mediaDevices?.enumerateDevices?.().catch(() => [])) || [];
    sel.innerHTML = '<option value="">Default camera</option>' + devs.filter(d => d.kind === 'videoinput').map((d, i) => `<option value="${d.deviceId}">${d.label || `Camera ${i + 1}`}</option>`).join('');
    sel.value = keep;
  };
  listCams();

  const show = (state: 'idle' | 'rec' | 'done') => {
    btn('start').hidden = state !== 'idle';
    btn('pause').hidden = btn('stop').hidden = timer.hidden = state !== 'rec';
    btn('download').hidden = btn('again').hidden = state !== 'done';
    root.querySelectorAll<HTMLInputElement | HTMLSelectElement>('.tool-panel input, .tool-panel select').forEach(el => (el.disabled = state === 'rec' || (el.name === 'screen' || el.name === 'sysaudio' ? !canScreen : false)));
    canvas.hidden = state === 'done'; result.hidden = state !== 'done'; empty.hidden = state !== 'idle';
  };

  // Draw one frame: the screen (or the camera alone) plus a round camera bubble.
  const draw = () => {
    const W = canvas.width, H = canvas.height;
    ctx.fillStyle = '#0c0f0d'; ctx.fillRect(0, 0, W, H);
    if (screen) {
      ctx.drawImage(screenVid, 0, 0, W, H);
      if (cam && camVid.videoWidth) {
        const d = Math.round(Math.min(W, H) * +$<HTMLSelectElement>('[name="size"]').value), m = Math.round(H * 0.035);
        const c = $<HTMLSelectElement>('[name="corner"]').value as Corner;
        const x = c.includes('r') ? W - d - m : m, y = c.includes('b') ? H - d - m : m;
        const vw = camVid.videoWidth, vh = camVid.videoHeight, s = Math.min(vw, vh);
        ctx.save(); ctx.beginPath(); ctx.arc(x + d / 2, y + d / 2, d / 2, 0, Math.PI * 2); ctx.clip();
        ctx.drawImage(camVid, (vw - s) / 2, (vh - s) / 2, s, s, x, y, d, d); ctx.restore();
        ctx.lineWidth = Math.max(3, d * 0.025); ctx.strokeStyle = '#1EA73F'; ctx.beginPath(); ctx.arc(x + d / 2, y + d / 2, d / 2, 0, Math.PI * 2); ctx.stroke();
      }
    } else if (cam && camVid.videoWidth) {
      ctx.drawImage(camVid, 0, 0, W, H);
    }
    if (recorder?.state === 'recording') timer.textContent = formatTime((performance.now() - startedAt - pausedFor) / 1000);
  };

  const stopTracks = () => {
    [screen, cam, mic].forEach(s => s?.getTracks().forEach(t => t.stop()));
    screen = cam = mic = null;
    ticker?.terminate(); ticker = null;
    audioCtx?.close(); audioCtx = null;
  };

  const start = async () => {
    msg.textContent = '';
    const wantScreen = canScreen && opt('screen').checked, wantCam = opt('camera').checked, wantMic = opt('mic').checked;
    if (!wantScreen && !wantCam) { msg.textContent = 'Choose the screen, the camera, or both.'; return; }
    try {
      if (wantScreen) screen = await navigator.mediaDevices.getDisplayMedia({ video: { frameRate: 30 }, audio: opt('sysaudio').checked });
      if (wantCam || wantMic) {
        const camId = $<HTMLSelectElement>('[name="cam"]').value;
        const s = await navigator.mediaDevices.getUserMedia({ video: wantCam ? { deviceId: camId ? { exact: camId } : undefined, width: { ideal: 1280 }, height: { ideal: 720 } } : false, audio: wantMic });
        if (wantCam) cam = new MediaStream(s.getVideoTracks());
        if (wantMic) mic = new MediaStream(s.getAudioTracks());
        listCams();
      }
    } catch (e) { stopTracks(); msg.textContent = describeMediaError(e); return; }

    if (screen) { screenVid.srcObject = screen; await screenVid.play(); }
    if (cam) { camVid.srcObject = cam; await camVid.play(); }
    const src = screen ? screen.getVideoTracks()[0].getSettings() : cam!.getVideoTracks()[0].getSettings();
    const scale = Math.min(1, 1920 / (src.width || 1280));
    canvas.width = Math.round((src.width || 1280) * scale); canvas.height = Math.round((src.height || 720) * scale);

    // Mix the mic and computer sound into one track.
    const audioTracks: MediaStreamTrack[] = [];
    const sources = [mic, screen].filter(s => s?.getAudioTracks().length) as MediaStream[];
    if (sources.length) {
      audioCtx = new AudioContext();
      const dest = audioCtx.createMediaStreamDestination();
      sources.forEach(s => audioCtx!.createMediaStreamSource(s).connect(dest));
      audioTracks.push(...dest.stream.getAudioTracks());
    }

    // A worker keeps frames coming while this tab is in the background (page timers get throttled there).
    ticker = new Worker(URL.createObjectURL(new Blob(['setInterval(() => postMessage(0), 1000 / 30)'], { type: 'text/javascript' })));
    ticker.onmessage = draw;

    const stream = new MediaStream([...canvas.captureStream(30).getVideoTracks(), ...audioTracks]);
    const type = pickRecorderType();
    recorder = new MediaRecorder(stream, type ? { mimeType: type, videoBitsPerSecond: 6_000_000 } : undefined);
    chunks = [];
    recorder.ondataavailable = e => { if (e.data.size) chunks.push(e.data); };
    recorder.onstop = finish;
    // Stopping from the browser's own "Stop sharing" bar ends the recording too.
    screen?.getVideoTracks()[0].addEventListener('ended', () => { if (recorder?.state !== 'inactive') recorder?.stop(); });
    recorder.start(1000);
    startedAt = performance.now(); pausedFor = 0;
    timer.textContent = '00:00';
    show('rec');
  };

  const finish = () => {
    stopTracks();
    const type = recorder?.mimeType || 'video/webm';
    const blob = new Blob(chunks, { type });
    if (url) URL.revokeObjectURL(url);
    url = URL.createObjectURL(blob);
    result.src = url;
    const a = btn('download') as HTMLAnchorElement;
    a.href = url; a.download = downloadName('screen-recording', type);
    a.textContent = `Download ${type.includes('mp4') ? 'MP4' : 'WebM'} · ${(blob.size / 1048576).toFixed(1)} MB`;
    recordUse('screen-recorder');
    show('done');
  };

  btn('start').addEventListener('click', start);
  btn('stop').addEventListener('click', () => recorder?.state !== 'inactive' && recorder?.stop());
  btn('pause').addEventListener('click', () => {
    if (!recorder) return;
    if (recorder.state === 'recording') { recorder.pause(); pausedAt = performance.now(); btn('pause').textContent = 'Resume'; }
    else if (recorder.state === 'paused') { recorder.resume(); pausedFor += performance.now() - pausedAt; btn('pause').textContent = 'Pause'; }
  });
  btn('again').addEventListener('click', () => { result.removeAttribute('src'); show('idle'); });
  // Leaving the page mid-recording would lose it: warn first.
  addEventListener('beforeunload', e => { if (recorder?.state === 'recording' || recorder?.state === 'paused') e.preventDefault(); });
  show('idle');
}
