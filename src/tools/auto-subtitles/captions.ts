// Caption helpers for Auto Subtitles: where to cut long audio, how to break long lines, and SRT / WebVTT output.
export interface Cue { start: number; end: number; text: string }

/** End positions (in samples) of pieces no longer than `max` seconds, each cut at the quietest 100 ms after `min` seconds. */
export function splitPoints(samples: Float32Array, rate: number, max = 30, min = 24): number[] {
  const cuts: number[] = [], win = Math.round(rate / 10);
  let from = 0;
  while (samples.length - from > max * rate) {
    let best = from + max * rate, quietest = Infinity;
    for (let i = from + min * rate; i + win <= from + max * rate; i += win) {
      let e = 0; for (let j = i; j < i + win; j++) e += samples[j] * samples[j];
      if (e < quietest) { quietest = e; best = i + (win >> 1); }
    }
    cuts.push(best); from = best;
  }
  cuts.push(samples.length);
  return cuts;
}

/** Split cues longer than `maxChars` at word boundaries; time is shared out by length. */
export function splitLong(cues: Cue[], maxChars = 42): Cue[] {
  const out: Cue[] = [];
  for (const c of cues) {
    const text = c.text.trim().replace(/\s+/g, ' ');
    if (!text) continue;
    if (text.length <= maxChars) { out.push({ start: c.start, end: c.end, text }); continue; }
    const parts: string[] = [];
    let line = '';
    for (const w of text.split(' ')) {
      if (line && (line + ' ' + w).length > maxChars) { parts.push(line); line = w; } else line = line ? `${line} ${w}` : w;
    }
    if (line) parts.push(line);
    const total = parts.reduce((n, p) => n + p.length, 0), span = c.end - c.start;
    let t = c.start;
    parts.forEach((p, i) => {
      const end = i === parts.length - 1 ? c.end : t + (span * p.length) / total;
      out.push({ start: t, end, text: p }); t = end;
    });
  }
  return out;
}

const stamp = (t: number, sep: string) => {
  const ms = Math.round(t * 1000), h = Math.floor(ms / 3600000), m = Math.floor(ms / 60000) % 60, s = Math.floor(ms / 1000) % 60;
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}${sep}${String(ms % 1000).padStart(3, '0')}`;
};

export const toSrt = (cues: Cue[]) => cues.map((c, i) => `${i + 1}\n${stamp(c.start, ',')} --> ${stamp(c.end, ',')}\n${c.text}\n`).join('\n');
export const toVtt = (cues: Cue[]) => 'WEBVTT\n\n' + cues.map(c => `${stamp(c.start, '.')} --> ${stamp(c.end, '.')}\n${c.text}\n`).join('\n');
export const cueAt = (cues: Cue[], t: number) => cues.find(c => t >= c.start && t < c.end);
