import { test, expect } from '@playwright/test';

test('every tool has a card with a preview and plan badges', async ({ page }) => {
  await page.goto('/tools/');
  const cards = page.locator('.tcard');
  await expect(cards).toHaveCount(32);
  await expect(page.locator('.tcard .pv')).toHaveCount(32);
  const first = cards.first();
  await expect(first.locator('.pl.free')).toHaveText('Free trial');
  await expect(first.locator('.pl.pro')).toHaveText('Pro');
  for (const h of await page.locator('.tcard .pl').evaluateAll(els => els.map(e => e.getBoundingClientRect().height))) expect(h).toBe(20);
});

test('previews load every image', async ({ page }) => {
  await page.goto('/tools/');
  await page.evaluate(async () => { for (let y = 0; y < document.body.scrollHeight; y += 600) { scrollTo(0, y); await new Promise(r => setTimeout(r, 40)); } });
  await page.waitForLoadState('networkidle');
  const broken = await page.evaluate(() => [...document.images].filter(i => i.complete && i.naturalWidth === 0).map(i => i.src));
  expect(broken).toEqual([]);
  const bg = await page.evaluate(() => [...document.querySelectorAll<HTMLElement>('.pv .img')].map(e => getComputedStyle(e).backgroundImage).filter(b => b.includes('url(')).length);
  expect(bg).toBeGreaterThan(20);
});
