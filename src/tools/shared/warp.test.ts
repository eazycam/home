import { describe, it, expect } from 'vitest';
import { squareToQuad, mapPoint } from './warp';

describe('squareToQuad', () => {
  const quad: [number, number][] = [[0.1, 0.2], [0.8, 0.15], [0.9, 0.85], [0.05, 0.9]];
  it('maps the unit square corners onto the quad corners', () => {
    const H = squareToQuad(quad);
    const out = [[0, 0], [1, 0], [1, 1], [0, 1]].map(([u, v]) => mapPoint(H, u, v));
    out.forEach((p, i) => { expect(p[0]).toBeCloseTo(quad[i][0], 6); expect(p[1]).toBeCloseTo(quad[i][1], 6); });
  });
  it('is the identity for the unit square', () => {
    const H = squareToQuad([[0, 0], [1, 0], [1, 1], [0, 1]]);
    expect(mapPoint(H, 0.3, 0.7)[0]).toBeCloseTo(0.3); expect(mapPoint(H, 0.3, 0.7)[1]).toBeCloseTo(0.7);
  });
});
