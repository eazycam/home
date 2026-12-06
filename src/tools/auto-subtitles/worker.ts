// Runs Whisper (transformers.js, ONNX on WebAssembly) off the main thread. The model downloads once from Hugging Face and
// the browser caches it. Audio arrives as 16 kHz mono samples; it is transcribed in ≤30 s pieces cut at pauses, and the
// captions for each piece are posted back as soon as they are ready.
import { pipeline, env } from '@huggingface/transformers';
import { splitPoints, type Cue } from './captions';

env.allowLocalModels = false;
const RATE = 16000;
const pipes = new Map<string, Promise<any>>();

const load = (model: string) => {
  if (!pipes.has(model)) {
    const files = new Map<string, [number, number]>();
    pipes.set(model, pipeline('automatic-speech-recognition', `onnx-community/${model}`, {
      dtype: 'q8', device: 'wasm',
      progress_callback: (p: any) => {
        if (p.status !== 'progress' || !p.total) return;
        files.set(p.file, [p.loaded, p.total]);
        let got = 0, all = 0; files.forEach(([l, t]) => { got += l; all += t; });
        postMessage({ type: 'load', loaded: got, total: all });
      },
    }).catch(e => { pipes.delete(model); throw e; }));
  }
  return pipes.get(model)!;
};

onmessage = async (e: MessageEvent<{ audio: Float32Array; model: string; language?: string }>) => {
  const { audio, model, language } = e.data;
  try {
    const asr = await load(model);
    postMessage({ type: 'ready' });
    const cuts = splitPoints(audio, RATE);
    let from = 0;
    for (const to of cuts) {
      const offset = from / RATE, piece = audio.subarray(from, to);
      const out = await asr(piece, { return_timestamps: true, task: 'transcribe', ...(language ? { language } : {}) });
      const cues: Cue[] = (out.chunks || []).map((c: any) => ({
        start: offset + (c.timestamp[0] ?? 0),
        end: offset + Math.min(c.timestamp[1] ?? piece.length / RATE, piece.length / RATE),
        text: c.text,
      }));
      postMessage({ type: 'cues', cues, done: to / audio.length });
      from = to;
    }
    postMessage({ type: 'done' });
  } catch (err) {
    postMessage({ type: 'error', message: String((err as Error)?.message || err) });
  }
};
