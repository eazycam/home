// Free-trial bookkeeping. Owner's decision: everything is free until billing exists, so LIMITS is empty and
// nothing is blocked or watermarked. Real limits plug in here later without touching the tools.
export interface Limit { uses?: number; maxHeight?: number; watermark?: boolean }
export const LIMITS: Record<string, Limit> = {};

const key = (slug: string) => `ez-trial:${slug}`;
const read = (slug: string) => { try { return Number(localStorage.getItem(key(slug)) || 0); } catch { return 0; } };

export function recordUse(slug: string): void {
  try { localStorage.setItem(key(slug), String(read(slug) + 1)); } catch { /* storage blocked: nothing to record */ }
}

export function remaining(slug: string): number {
  const max = LIMITS[slug]?.uses;
  return max == null ? Infinity : Math.max(0, max - read(slug));
}
