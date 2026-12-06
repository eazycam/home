import { describe, it, expect } from 'vitest';
import { formatTime, downloadName, describeMediaError } from './media';

describe('media helpers', () => {
  it('formats recording time', () => { expect(formatTime(5)).toBe('00:05'); expect(formatTime(3725)).toBe('1:02:05'); });
  it('names downloads by format', () => { expect(downloadName('x', 'video/mp4')).toMatch(/^x-\d{4}-\d\d-\d\d-\d{4}\.mp4$/); expect(downloadName('x', 'video/webm')).toMatch(/\.webm$/); });
  it('explains blocked access', () => expect(describeMediaError(new DOMException('', 'NotAllowedError'))).toMatch(/allow/i));
});
