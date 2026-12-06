import { test, expect } from '@playwright/test';

test('nav shows wordmark and links', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto('/');
  const mark = page.locator('.nav .wordmark');
  await expect(mark).toHaveText('eazycam');
  await expect(mark.locator('span')).toHaveCSS('color', 'rgb(30, 167, 63)');
  await expect(page.locator('#mainNav a')).toHaveCount(4);
  for (const a of await page.locator('#mainNav a').all()) await expect(a).toBeVisible();
});

test('menu works on phone', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/');
  const btn = page.locator('#menuBtn');
  await expect(page.locator('#mainNav a').first()).toBeHidden();
  await btn.click();
  await expect(btn).toHaveAttribute('aria-expanded', 'true');
  await expect(page.locator('#mainNav a').first()).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(btn).toHaveAttribute('aria-expanded', 'false');
});

test('theme persists across pages', async ({ page }) => {
  await page.goto('/');
  await page.locator('#theme').click();
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
  await page.goto('/eazycam/');
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
});

for (const width of [360, 1440]) {
  test(`no horizontal scroll at ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 900 });
    await page.goto('/');
    expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)).toBe(0);
  });
}
