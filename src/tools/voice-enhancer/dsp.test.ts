import { describe, it, expect } from 'vitest';
import { noiseFloorDb, speechLevelDb, normalize, encodeWav, peaks, estimateLag } from './dsp';

const RATE = 8000;
const sine = (amp: number, secs: number) => Float32Array.from({ length: RATE * secs }, (_, i) => amp * Math.sin((2 * Math.PI * 220 * i) / RATE));
const db = (a: number) => 20 * Math.log10(a);

describe('levels', () => {
  it('measures the speech level of a steady tone (RMS)', () => {
    expect(speechLevelDb(sine(0.1, 2), RATE)).toBeCloseTo(db(0.1 / Math.SQRT2), 0);
  });
  it('finds the noise floor in the quiet parts', () => {
    const x = new Float32Array(RATE * 4);
    for (let i = 0; i < x.length; i++) x[i] = (i < RATE ? 0.001 : 0.3) * Math.sin(i);
    expect(noiseFloorDb(x, RATE)).toBeLessThan(-55);
    expect(speechLevelDb(x, RATE)).toBeGreaterThan(-15);
  });
});

describe('normalize', () => {
  it('brings quiet speech up to the target level', () => {
    const x = sine(0.01, 2), gain = normalize(x, RATE, -18);
    expect(gain).toBeGreaterThan(20);
    expect(speechLevelDb(x, RATE)).toBeCloseTo(-18, 0);
  });
  it('never clips', () => {
    const x = sine(0.9, 1); x[100] = 3;
    normalize(x, RATE, -6);
    expect(Math.max(...x.map(Math.abs))).toBeLessThanOrEqual(1);
  });
  it('leaves silence alone', () => {
    const x = new Float32Array(RATE);
    expect(normalize(x, RATE)).toBe(0);
    expect(x.every(v => v === 0)).toBe(true);
  });
});

describe('encodeWav', () => {
  it('writes a 16-bit PCM WAV header and data', async () => {
    const blob = encodeWav([new Float32Array([0, 1, -1])], 48000);
    const v = new DataView(await blob.arrayBuffer());
    const tag = (o: number) => String.fromCharCode(...[0, 1, 2, 3].map(i => v.getUint8(o + i)));
    expect(tag(0)).toBe('RIFF'); expect(tag(8)).toBe('WAVE'); expect(tag(36)).toBe('data');
    expect(v.getUint32(24, true)).toBe(48000); expect(v.getUint16(34, true)).toBe(16);
    expect(blob.size).toBe(44 + 6);
    expect(v.getInt16(46, true)).toBe(32767); expect(v.getInt16(48, true)).toBe(-32768);
  });
});

describe('peaks', () => {
  it('summarises a signal into bars for drawing', () => {
    const p = peaks(Float32Array.from([0, 0.5, -1, 0.25]), 2);
    expect(Array.from(p)).toEqual([0.5, 1]);
  });
});

describe('estimateLag', () => {
  it('finds how many samples the processed signal trails the original', () => {
    const a = Float32Array.from({ length: 20000 }, (_, i) => Math.sin(i * 0.05) * Math.sin(i * 0.0031) + (((i * 7919) % 97) / 97 - 0.5) * 0.3);
    const b = new Float32Array(a.length); b.set(a.subarray(0, a.length - 640), 640);
    expect(estimateLag(a, b, 2000)).toBe(640);
    expect(estimateLag(a, a, 2000)).toBe(0);
  });
});
