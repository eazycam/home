import { test, expect, type Page } from '@playwright/test';
import path from 'node:path';

const alphaAt = (page: Page, fx: number, fy: number) => page.locator('.pr-out').evaluate((c: HTMLCanvasElement, [x, y]: number[]) => c.getContext('2d')!.getImageData(Math.floor(c.width * x), Math.floor(c.height * y), 1, 1).data[3], [fx, fy]);

test('the tool is live', async ({ page }) => {
  await page.goto('/tools/photo-bg-remover/');
  await expect(page.locator('.soon-note')).toHaveCount(0);
  await expect(page.locator('#tool-app .pr')).toBeVisible();
});

test('removes the background around a person automatically', async ({ page }) => {
  test.setTimeout(90_000);
  await page.goto('/tools/photo-bg-remover/');
  await page.locator('#tool-app input[type=file]').setInputFiles(path.resolve('public/img/px-4126695.jpg'));
  await expect(page.locator('#tool-app .pr-status')).toHaveText(/done/i, { timeout: 60000 });
  expect(await alphaAt(page, 0.04, 0.06)).toBeLessThan(30);    // wall in the corner: removed
  expect(await alphaAt(page, 0.5, 0.75)).toBeGreaterThan(220);  // jumper: kept
});

test('downloads a transparent PNG', async ({ page }) => {
  test.setTimeout(90_000);
  await page.goto('/tools/photo-bg-remover/');
  await page.locator('#tool-app input[type=file]').setInputFiles(path.resolve('public/img/px-4126695.jpg'));
  await expect(page.locator('#tool-app .pr-status')).toHaveText(/done/i, { timeout: 60000 });
  const [dl] = await Promise.all([page.waitForEvent('download'), page.locator('#tool-app').getByRole('button', { name: /Download PNG/ }).click()]);
  expect(dl.suggestedFilename()).toMatch(/\.png$/);
});

test('a white background option fills the removed area', async ({ page }) => {
  test.setTimeout(90_000);
  await page.goto('/tools/photo-bg-remover/');
  await page.locator('#tool-app input[type=file]').setInputFiles(path.resolve('public/img/px-4126695.jpg'));
  await expect(page.locator('#tool-app .pr-status')).toHaveText(/done/i, { timeout: 60000 });
  await page.locator('#tool-app').getByRole('radio', { name: 'White' }).check();
  expect(await alphaAt(page, 0.04, 0.06)).toBe(255);
});

test('tap-to-select keeps an object you tap', async ({ page }) => {
  test.setTimeout(90_000);
  await page.goto('/tools/photo-bg-remover/');
  await page.locator('#tool-app').getByRole('radio', { name: 'Tap to select' }).check();
  await page.locator('#tool-app input[type=file]').setInputFiles(path.resolve('public/img/desk.jpg'));
  const src = page.locator('.pr-src');
  await expect(src).toBeVisible();
  const b = (await src.boundingBox())!;
  await page.mouse.click(b.x + b.width * 0.5, b.y + b.height * 0.5);   // the coffee cup in the middle
  await expect(page.locator('#tool-app .pr-status')).toHaveText(/done/i, { timeout: 60000 });
  expect(await alphaAt(page, 0.5, 0.5)).toBeGreaterThan(200);
  expect(await alphaAt(page, 0.03, 0.03)).toBeLessThan(40);
});
