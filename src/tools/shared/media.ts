// Helpers shared by the camera and recording tools.

/** The best recording format this browser supports: MP4 where possible (easy to share), else WebM. */
export function pickRecorderType(): string {
  const types = ['video/mp4;codecs=avc1.42E01E,mp4a.40.2', 'video/mp4', 'video/webm;codecs=vp9,opus', 'video/webm;codecs=vp8,opus', 'video/webm'];
  return typeof MediaRecorder === 'undefined' ? '' : types.find(t => MediaRecorder.isTypeSupported(t)) || '';
}

/** A plain-language message for camera / mic / screen errors. */
export function describeMediaError(e: unknown): string {
  const name = (e as DOMException)?.name;
  if (name === 'NotAllowedError' || name === 'SecurityError') return 'Access was blocked. Click the camera icon in the address bar, allow the camera, microphone or screen, then try again.';
  if (name === 'NotFoundError' || name === 'OverconstrainedError') return 'No camera or microphone was found. Plug one in, or connect your phone with Eazycam, then try again.';
  if (name === 'NotReadableError' || name === 'AbortError') return 'Your camera is busy in another app (like Zoom). Close it there, then try again.';
  return 'Something went wrong starting the recording. Please try again.';
}

/** mm:ss, or h:mm:ss past an hour. */
export function formatTime(sec: number): string {
  const s = Math.max(0, Math.floor(sec)), h = Math.floor(s / 3600), m = Math.floor((s % 3600) / 60), r = s % 60;
  const p = (n: number) => String(n).padStart(2, '0');
  return h ? `${h}:${p(m)}:${p(r)}` : `${p(m)}:${p(r)}`;
}

/** e.g. screen-recording-2026-12-06-1430.mp4 */
export function downloadName(base: string, mime: string): string {
  const d = new Date(), p = (n: number) => String(n).padStart(2, '0');
  return `${base}-${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}-${p(d.getHours())}${p(d.getMinutes())}.${mime.includes('mp4') ? 'mp4' : 'webm'}`;
}
