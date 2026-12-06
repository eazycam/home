import { describe, it, expect } from 'vitest';
import { TOOLS, CATS, toolBySlug, related } from './tools';

describe('tools data', () => {
  it('has all 32 tools', () => expect(TOOLS).toHaveLength(32));

  it('has unique, URL-safe slugs', () => {
    const slugs = TOOLS.map(t => t.slug);
    expect(new Set(slugs).size).toBe(slugs.length);
    for (const s of slugs) expect(s).toMatch(/^[a-z0-9-]+$/);
  });

  it('puts every tool in a known category', () => {
    for (const t of TOOLS) expect(Object.keys(CATS)).toContain(t.cat);
  });

  it('marks exactly the five server tools as AI', () => {
    expect(TOOLS.filter(t => t.runs === 'ai').map(t => t.slug).sort()).toEqual(['ai-headshot', 'podcast-recorder', 'shorts-clipper', 'transcript-summary', 'video-message']);
  });

  it('gives every tool at least two FAQ entries', () => {
    for (const t of TOOLS) expect(t.faq.length).toBeGreaterThanOrEqual(2);
  });

  it('finds tools by slug and never relates a tool to itself', () => {
    const t = toolBySlug('teleprompter')!;
    expect(t.name).toBe('Teleprompter');
    expect(related(t).map(r => r.slug)).not.toContain('teleprompter');
    expect(related(t).every(r => r.cat === t.cat)).toBe(true);
  });
});
