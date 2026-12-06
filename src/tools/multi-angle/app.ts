// Multi-angle Recorder: record up to three cameras at once (your laptop camera plus phones through Eazycam), each to its
// own file with the same start and stop, plus an optional combined side-by-side video. Everything stays on the device.
import { recordUse } from '../shared/trial';
import { describeMediaError, downloadName, formatTime, pickRecorderType } from '../shared/media';

interface Cam { id: string; label: string; stream: MediaStream | null; on: boolean }
const MAX = 3;

export function mount(root: HTMLElement) {
  root.innerHTML = `
  <div class="ma tool">
    <div class="tool-panel">
      <fieldset class="tool-group"><legend>Cameras</legend><div class="ma-cams"><p class="tool-note">Press “Show my cameras” to see every camera on this computer, including phones connected with Eazycam.</p></div></fieldset>
      <label class="tool-field">Microphone <select name="mic"><option value="">Default microphone</option><option value="none">No sound</option></select></label>
      <label class="check"><input type="checkbox" name="combined" checked> Also save a combined side-by-side video</label>
      <p class="tool-note">Each camera is saved as its own file, all starting and stopping together, so they line up in any editor.</p>
    </div>
    <div class="tool-stage">
      <div class="ma-grid"><div class="ma-empty"><b>No cameras yet</b><span>Connect your phone with Eazycam to add a second angle, then press “Show my cameras”.</span></div></div>
      <div class="tool-bar">
        <span class="sr-timer ma-timer" hidden>00:00</span>
        <button class="btn btn-ghost" data-act="list" type="button">Show my cameras</button>
        <button class="btn btn-primary" data-act="start" type="button" hidden>Start recording</button>
        <button class="btn btn-primary sr-stop" data-act="stop" type="button" hidden>Stop</button>
      </div>
      <div class="ma-files" hidden></div>
      <p class="tool-msg" role="status"></p>
    </div>
  </div>`;

  const $ = <T extends Element = HTMLElement>(s: string) => root.querySelector<T>(s)!;
  const msg = (t: string) => ($('.tool-msg').textContent = t);
  const grid = $('.ma-grid'), timer = $('.ma-timer');
  let cams: Cam[] = [], recorders: { rec: MediaRecorder; name: string; chunks: Blob[] }[] = [], mic: MediaStream | null = null;
  let ticker: Worker | null = null, t0 = 0, tick = 0, pending = 0;

  const tiles = () => {
    const on = cams.filter(c => c.on && c.stream);
    grid.innerHTML = on.length ? '' : '<div class="ma-empty"><b>Pick at least one camera</b><span>Tick the cameras you want to record.</span></div>';
    grid.dataset.count = String(on.length);
    on.forEach(c => {
      const t = document.createElement('figure'); t.className = 'ma-tile';
      const v = document.createElement('video'); v.muted = true; v.playsInline = true; v.autoplay = true; v.srcObject = c.stream;
      t.append(v); t.insertAdjacentHTML('beforeend', `<figcaption>${c.label}</figcaption>`); grid.append(t);
    });
    $('[data-act="start"]').hidden = !on.length;
  };

  const openCam = async (c: Cam) => {
    try { c.stream = await navigator.mediaDevices.getUserMedia({ audio: false, video: { deviceId: { exact: c.id }, width: { ideal: 1920 }, height: { ideal: 1080 } } }); }
    catch (e) { c.on = false; msg(`${c.label}: ${describeMediaError(e)}`); }
  };
  const closeCam = (c: Cam) => { c.stream?.getTracks().forEach(t => t.stop()); c.stream = null; };

  $('[data-act="list"]').addEventListener('click', async () => {
    msg('');
    try { (await navigator.mediaDevices.getUserMedia({ video: true, audio: true })).getTracks().forEach(t => t.stop()); }   // permission + device names
    catch (e) { msg(describeMediaError(e)); return; }
    const devs = await navigator.mediaDevices.enumerateDevices();
    cams.forEach(closeCam);
    cams = devs.filter(d => d.kind === 'videoinput').map((d, i) => ({ id: d.deviceId, label: d.label || `Camera ${i + 1}`, stream: null, on: i < MAX }));
    const mics = devs.filter(d => d.kind === 'audioinput');
    $<HTMLSelectElement>('[name="mic"]').innerHTML = '<option value="">Default microphone</option><option value="none">No sound</option>' + mics.map((m, i) => `<option value="${m.deviceId}">${m.label || `Microphone ${i + 1}`}</option>`).join('');
    $('.ma-cams').innerHTML = cams.length
      ? cams.map((c, i) => `<label class="check ma-cam"><input type="checkbox" data-i="${i}" ${c.on ? 'checked' : ''}> ${c.label}</label>`).join('') + (cams.length > MAX ? `<p class="tool-note">Up to ${MAX} cameras at once.</p>` : '')
      : '<p class="tool-note">No cameras found. Plug one in, or connect your phone with Eazycam.</p>';
    await Promise.all(cams.filter(c => c.on).map(openCam));
    tiles();
    $('[data-act="list"]').textContent = 'Refresh cameras';
  });

  $('.ma-cams').addEventListener('change', async e => {
    const box = e.target as HTMLInputElement; if (box.dataset.i == null) return;
    const c = cams[+box.dataset.i];
    if (box.checked && cams.filter(x => x.on).length >= MAX) { box.checked = false; msg(`Up to ${MAX} cameras at once.`); return; }
    c.on = box.checked;
    if (c.on) await openCam(c); else closeCam(c);
    tiles();
  });

  const start = async () => {
    msg('');
    const on = cams.filter(c => c.on && c.stream);
    if (!on.length) return;
    const micId = $<HTMLSelectElement>('[name="mic"]').value;
    mic = null;
    if (micId !== 'none') { try { mic = await navigator.mediaDevices.getUserMedia({ audio: micId ? { deviceId: { exact: micId } } : true }); } catch { msg('Recording without sound: the microphone isn’t available.'); } }
    const type = pickRecorderType();
    const make = (stream: MediaStream, name: string) => {
      const rec = new MediaRecorder(stream, type ? { mimeType: type, videoBitsPerSecond: 8_000_000 } : undefined), r = { rec, name, chunks: [] as Blob[] };
      rec.ondataavailable = e => e.data.size && r.chunks.push(e.data);
      rec.onstop = () => { if (--pending === 0) finish(); };
      recorders.push(r);
    };
    recorders = [];
    on.forEach((c, i) => make(new MediaStream([...c.stream!.getVideoTracks(), ...(mic ? mic.getAudioTracks().map(t => t.clone()) : [])]), `angle-${i + 1}-${c.label.replace(/[^a-z0-9]+/gi, '-').toLowerCase().slice(0, 30)}`));

    if ($<HTMLInputElement>('[name="combined"]').checked && on.length > 1) {
      // Side-by-side grid, drawn by a worker-driven clock so it keeps going in a background tab.
      const vids = [...grid.querySelectorAll('video')];
      const cv = document.createElement('canvas'); cv.width = 1920; cv.height = on.length === 2 ? 540 : 1080;
      const g = cv.getContext('2d')!;
      ticker = new Worker(URL.createObjectURL(new Blob(['setInterval(() => postMessage(0), 1000 / 30)'], { type: 'text/javascript' })));
      ticker.onmessage = () => {
        g.fillStyle = '#000'; g.fillRect(0, 0, cv.width, cv.height);
        const cells = on.length === 2 ? [[0, 0, 960, 540], [960, 0, 960, 540]] : [[0, 0, 960, 540], [960, 0, 960, 540], [480, 540, 960, 540]];
        vids.forEach((v, i) => { const [x, y, w, h] = cells[i]; if (!v.videoWidth) return; const k = Math.min(w / v.videoWidth, h / v.videoHeight), dw = v.videoWidth * k, dh = v.videoHeight * k; g.drawImage(v, x + (w - dw) / 2, y + (h - dh) / 2, dw, dh); });
      };
      make(new MediaStream([...cv.captureStream(30).getVideoTracks(), ...(mic ? mic.getAudioTracks().map(t => t.clone()) : [])]), 'combined');
    }
    pending = recorders.length;
    recorders.forEach(r => r.rec.start(1000));   // started together, so the files line up
    t0 = performance.now(); timer.textContent = '00:00'; timer.hidden = false;
    tick = window.setInterval(() => (timer.textContent = formatTime((performance.now() - t0) / 1000)), 250);
    $('[data-act="start"]').hidden = true; $('[data-act="stop"]').hidden = false; $('[data-act="list"]').hidden = true; $('.ma-files').hidden = true;
    root.querySelectorAll<HTMLInputElement>('.tool-panel input, .tool-panel select').forEach(el => (el.disabled = true));
  };

  const finish = () => {
    clearInterval(tick); ticker?.terminate(); ticker = null; mic?.getTracks().forEach(t => t.stop());
    const files = $('.ma-files');
    files.innerHTML = '<b>Your recordings</b>' + recorders.map(r => {
      const blob = new Blob(r.chunks, { type: r.rec.mimeType }), url = URL.createObjectURL(blob);
      return `<a class="btn btn-ghost" href="${url}" download="${downloadName(r.name, r.rec.mimeType)}">${r.name === 'combined' ? 'Combined video' : r.name.replace(/^angle-(\d+)-/, 'Angle $1 · ')} · ${(blob.size / 1048576).toFixed(1)} MB</a>`;
    }).join('') + (recorders.length > 1 ? '<button class="btn btn-primary" data-act="all" type="button">Download all</button>' : '');
    files.hidden = false;
    files.querySelector('[data-act="all"]')?.addEventListener('click', () => files.querySelectorAll<HTMLAnchorElement>('a[download]').forEach((a, i) => setTimeout(() => a.click(), i * 400)));
    timer.hidden = true; $('[data-act="stop"]').hidden = true; $('[data-act="start"]').hidden = false; $('[data-act="list"]').hidden = false;
    root.querySelectorAll<HTMLInputElement>('.tool-panel input, .tool-panel select').forEach(el => (el.disabled = false));
    recordUse('multi-angle');
  };

  $('[data-act="start"]').addEventListener('click', start);
  $('[data-act="stop"]').addEventListener('click', () => recorders.forEach(r => r.rec.state !== 'inactive' && r.rec.stop()));
  addEventListener('beforeunload', e => { if (recorders.some(r => r.rec.state === 'recording')) e.preventDefault(); });
}
