// Loads Google MediaPipe Tasks Vision and its engine (wasm). The engine version must match the installed package
// exactly, so package.json pins it and this constant follows it.
export const MP_VERSION = '1.3.0';

let cached: Promise<{ vision: typeof import('@mediapipe/tasks-vision'); files: any }> | null = null;

export function loadVision() {
  cached ||= (async () => {
    const vision = await import('@mediapipe/tasks-vision');
    const files = await vision.FilesetResolver.forVisionTasks(`https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@${MP_VERSION}/wasm`);
    return { vision, files };
  })().catch(e => { cached = null; throw e; });
  return cached;
}
