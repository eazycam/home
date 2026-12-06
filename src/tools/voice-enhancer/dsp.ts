// Voice Enhancer signal helpers: level measurement on 50 ms blocks, loudness levelling with a soft limiter, WAV output.
const BLOCK_MS = 50;

function blockDb(x: Float32Array, rate: number): number[] {
  const n = Math.max(1, Math.round((rate * BLOCK_MS) / 1000)), out: number[] = [];
  for (let i = 0; i + n <= x.length; i += n) {
    let e = 0; for (let j = i; j < i + n; j++) e += x[j] * x[j];
    out.push(10 * Math.log10(e / n + 1e-12));
  }
  return out;
}

/** Level of the quiet parts (10th percentile of block levels), in dBFS. */
export function noiseFloorDb(x: Float32Array, rate: number) {
  const b = blockDb(x, rate).sort((a, c) => a - c);
  return b.length ? b[Math.floor(b.length * 0.1)] : -120;
}

/** Average level of the loud (spoken) parts, gated like loudness meters: blocks above −60 dB and within 15 dB of the loudest. */
export function speechLevelDb(x: Float32Array, rate: number) {
  const b = blockDb(x, rate).filter(v => v > -60);
  if (!b.length) return -120;
  const top = b.slice().sort((a, c) => c - a)[Math.floor(b.length * 0.05)];
  const loud = b.filter(v => v > top - 15);
  return 10 * Math.log10(loud.reduce((s, v) => s + 10 ** (v / 10), 0) / loud.length);
}

/** Scale speech to `targetDb` (gain limited to −12…+30 dB), then soft-limit peaks under 0 dBFS. Returns the gain in dB. */
export function normalize(x: Float32Array, rate: number, targetDb = -18) {
  const level = speechLevelDb(x, rate);
  if (level <= -119) return 0;
  const gainDb = Math.max(-12, Math.min(30, targetDb - level)), g = 10 ** (gainDb / 20), t = 0.89;
  for (let i = 0; i < x.length; i++) {
    const v = x[i] * g, a = Math.abs(v);
    x[i] = a <= t ? v : Math.sign(v) * Math.min(1, t + (1 - t) * Math.tanh((a - t) / (1 - t)));
  }
  return gainDb;
}

/** Peak per bar, for drawing a waveform. */
export function peaks(x: Float32Array, bars: number) {
  const out = new Float32Array(bars), step = x.length / bars;
  for (let b = 0; b < bars; b++) {
    let m = 0; for (let i = Math.floor(b * step); i < Math.floor((b + 1) * step); i++) m = Math.max(m, Math.abs(x[i]));
    out[b] = m;
  }
  return out;
}

/** 16-bit PCM WAV. */
export function encodeWav(channels: Float32Array[], rate: number): Blob {
  const ch = channels.length, n = channels[0].length, buf = new ArrayBuffer(44 + n * ch * 2), v = new DataView(buf);
  const str = (o: number, s: string) => [...s].forEach((c, i) => v.setUint8(o + i, c.charCodeAt(0)));
  str(0, 'RIFF'); v.setUint32(4, 36 + n * ch * 2, true); str(8, 'WAVE'); str(12, 'fmt ');
  v.setUint32(16, 16, true); v.setUint16(20, 1, true); v.setUint16(22, ch, true); v.setUint32(24, rate, true);
  v.setUint32(28, rate * ch * 2, true); v.setUint16(32, ch * 2, true); v.setUint16(34, 16, true); str(36, 'data'); v.setUint32(40, n * ch * 2, true);
  for (let i = 0, o = 44; i < n; i++) for (let c = 0; c < ch; c++, o += 2) {
    const s = Math.max(-1, Math.min(1, channels[c][i]));
    v.setInt16(o, s < 0 ? Math.round(s * 32768) : Math.round(s * 32767), true);
  }
  return new Blob([buf], { type: 'audio/wav' });
}

/** Delay (in samples, 0…maxLag) of `b` behind `a`, from cross-correlation over the loudest stretch of `a`. */
export function estimateLag(a: Float32Array, b: Float32Array, maxLag: number) {
  const win = Math.min(12000, a.length - maxLag);
  if (win <= 0) return 0;
  let start = 0, best = -1;
  for (let i = 0; i + win + maxLag <= a.length; i += win >> 1) {   // pick the loudest window
    let e = 0; for (let j = i; j < i + win; j += 4) e += a[j] * a[j];
    if (e > best) { best = e; start = i; }
  }
  let lag = 0, top = -Infinity;
  for (let l = 0; l <= maxLag; l++) {
    let s = 0; for (let j = start; j < start + win; j += 2) s += a[j] * b[j + l];
    if (s > top) { top = s; lag = l; }
  }
  return lag;
}
