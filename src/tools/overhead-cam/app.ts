// Overhead Hands Cam: point a phone (or any camera) down at the desk, drag the corners onto your work area, and get a
// flat top-down view to show on a call (full screen or screen share) or record.
import { mountWarpTool } from '../shared/warp-ui';
import { recordUse } from '../shared/trial';
import { pickRecorderType, downloadName, formatTime } from '../shared/media';

export function mount(root: HTMLElement) {
  mountWarpTool(root, {
    slug: 'overhead-cam', out: [1280, 720], looks: [[0, 'As shot'], [1, 'Enhanced'], [2, 'Black & white']], defaultLook: 1,
    hint: 'Point your camera down at the desk, then press Start camera.',
    actionsHtml: '<button class="btn btn-ghost" data-act="rec" type="button">Record</button><span class="sr-timer oc-timer" hidden>00:00</span><a class="btn btn-primary oc-dl" hidden>Download</a>',
  }, ({ root, canvas, running, msg }) => {
    const $ = <T extends Element = HTMLElement>(s: string) => root.querySelector<T>(s)!;
    let rec: MediaRecorder | null = null, chunks: Blob[] = [], t0 = 0, tick = 0;
    $('[data-act="rec"]').addEventListener('click', async () => {
      if (rec) { rec.stop(); return; }
      if (!running()) { msg('Start the camera first.'); return; }
      const tracks = [...canvas.captureStream(30).getVideoTracks()];
      try { tracks.push(...(await navigator.mediaDevices.getUserMedia({ audio: true })).getAudioTracks()); } catch { /* record without sound */ }
      const type = pickRecorderType();
      rec = new MediaRecorder(new MediaStream(tracks), type ? { mimeType: type } : undefined);
      chunks = [];
      rec.ondataavailable = e => e.data.size && chunks.push(e.data);
      rec.onstop = () => {
        tracks.forEach(t => t.kind === 'audio' && t.stop());
        const blob = new Blob(chunks, { type: rec!.mimeType }), a = $<HTMLAnchorElement>('.oc-dl');
        a.href = URL.createObjectURL(blob); a.download = downloadName('overhead-cam', rec!.mimeType); a.textContent = `Download recording · ${(blob.size / 1048576).toFixed(1)} MB`; a.hidden = false;
        rec = null; clearInterval(tick); $('.oc-timer').hidden = true; $('[data-act="rec"]').textContent = 'Record';
        recordUse('overhead-cam');
      };
      rec.start(1000); t0 = performance.now();
      $('.oc-timer').hidden = false; $('[data-act="rec"]').textContent = 'Stop recording'; $<HTMLAnchorElement>('.oc-dl').hidden = true;
      tick = window.setInterval(() => ($('.oc-timer').textContent = formatTime((performance.now() - t0) / 1000)), 500);
    });
  });
}
