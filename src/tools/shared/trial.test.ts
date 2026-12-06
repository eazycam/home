import { describe, it, expect } from 'vitest';
import { remaining, recordUse, LIMITS } from './trial';

describe('trial', () => {
  it('has no limits configured yet', () => expect(LIMITS).toEqual({}));
  it('is unlimited when no limit is set', () => expect(remaining('teleprompter')).toBe(Infinity));
  it('never throws without localStorage', () => expect(() => recordUse('teleprompter')).not.toThrow());
});
