import { describe, it, expect } from 'vitest';
import { splitPoints, splitLong, toSrt, toVtt, cueAt } from './captions';

describe('splitPoints', () => {
  it('cuts long audio at the quietest moment between 24 and 30 seconds', () => {
    const rate = 1000, s = new Float32Array(70 * rate).fill(0.5);
    s.fill(0, 27 * rate, 27.2 * rate);                 // a pause at 27 s
    const cuts = splitPoints(s, rate);
    expect(cuts[0]).toBeGreaterThanOrEqual(27 * rate);
    expect(cuts[0]).toBeLessThan(27.2 * rate);
    expect(cuts.at(-1)).toBe(s.length);
    cuts.reduce((a, b) => (expect(b - a).toBeLessThanOrEqual(30 * rate), b), 0);
  });
  it('keeps short audio in one piece', () => {
    expect(splitPoints(new Float32Array(5000), 1000)).toEqual([5000]);
  });
});

describe('splitLong', () => {
  it('breaks a long cue into readable pieces with proportional timing', () => {
    const text = 'one two three four five six seven eight nine ten eleven twelve thirteen fourteen fifteen sixteen';
    const out = splitLong([{ start: 0, end: 10, text }], 42);
    expect(out.length).toBeGreaterThan(1);
    out.forEach(c => expect(c.text.length).toBeLessThanOrEqual(42));
    expect(out[0].start).toBe(0); expect(out.at(-1)!.end).toBe(10);
    expect(out.map(c => c.text).join(' ')).toBe(text);
  });
  it('leaves short cues alone and trims spaces', () => {
    expect(splitLong([{ start: 1, end: 2, text: '  Hello there ' }])).toEqual([{ start: 1, end: 2, text: 'Hello there' }]);
  });
});

describe('formats', () => {
  const cues = [{ start: 0.5, end: 2.25, text: 'Hello' }, { start: 61.0, end: 3725.5, text: 'World' }];
  it('writes SRT', () => {
    expect(toSrt(cues)).toBe('1\n00:00:00,500 --> 00:00:02,250\nHello\n\n2\n00:01:01,000 --> 01:02:05,500\nWorld\n');
  });
  it('writes WebVTT', () => {
    expect(toVtt(cues)).toBe('WEBVTT\n\n00:00:00.500 --> 00:00:02.250\nHello\n\n00:01:01.000 --> 01:02:05.500\nWorld\n');
  });
  it('finds the cue showing at a time', () => {
    expect(cueAt(cues, 1)?.text).toBe('Hello');
    expect(cueAt(cues, 3)).toBeUndefined();
  });
});
