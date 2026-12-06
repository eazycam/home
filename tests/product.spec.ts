import { test, expect } from '@playwright/test';

test('product page heading and structured data', async ({ page }) => {
  await page.goto('/eazycam/');
  await expect(page.locator('h1')).toHaveText('Use your phone as a webcam for your PC.');
  const ld = await page.locator('script[type="application/ld+json"]').textContent();
  expect(ld).toContain('"@type":"SoftwareApplication"');
});

test('USB scene says USB on both screens', async ({ page }) => {
  await page.goto('/eazycam/');
  const scene = page.locator('.usb-scene');
  await expect(scene.locator('.dev-phone')).toContainText('USB · 3 ms');
  await expect(scene.locator('.dev-book')).toContainText('USB · 3 ms');
});

test('product page fits a 360px phone', async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 800 });
  await page.goto('/eazycam/');
  await page.waitForTimeout(400);
  expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)).toBe(0);
});

test('requirements table is styled', async ({ page }) => {
  await page.goto('/eazycam/');
  await expect(page.locator('.req-wrap')).toHaveCSS('border-top-style', 'solid');
  await expect(page.locator('.req th').first()).toHaveCSS('padding-left', '16px');
});
