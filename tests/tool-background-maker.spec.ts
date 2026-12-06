import { test, expect } from '@playwright/test';
import path from 'node:path';

const dataUrl = (page: any) => page.locator('.bg-canvas').evaluate((c: HTMLCanvasElement) => c.toDataURL());

test('the tool is live with a preview', async ({ page }) => {
  await page.goto('/tools/background-maker/');
  await expect(page.locator('.soon-note')).toHaveCount(0);
  await expect(page.locator('#tool-app .bg-canvas')).toBeVisible();
});

test('typing your name changes the background', async ({ page }) => {
  await page.goto('/tools/background-maker/');
  const before = await dataUrl(page);
  await page.locator('#tool-app').getByLabel('Name').fill('Priya Sharma');
  expect(await dataUrl(page)).not.toBe(before);
});

test('templates change the look', async ({ page }) => {
  await page.goto('/tools/background-maker/');
  const before = await dataUrl(page);
  await page.locator('#tool-app .bg-tpl').nth(2).click();
  expect(await dataUrl(page)).not.toBe(before);
});

test('one tap downloads a 1920 × 1080 PNG', async ({ page }) => {
  await page.goto('/tools/background-maker/');
  const [dl] = await Promise.all([page.waitForEvent('download'), page.locator('#tool-app').getByRole('button', { name: 'Download background' }).click()]);
  expect(dl.suggestedFilename()).toMatch(/\.png$/);
  const size = await page.evaluate(() => new Promise<number[]>(res => { const c = document.querySelector<HTMLCanvasElement>('.bg-canvas')!; res([c.width, c.height]); }));
  expect(size).toEqual([1920, 1080]);
});

test('a logo can be added from your device', async ({ page }) => {
  await page.goto('/tools/background-maker/');
  const before = await dataUrl(page);
  await page.locator('#tool-app input[type=file]').setInputFiles(path.resolve('public/img/px-7606041.jpg'));
  await expect.poll(() => dataUrl(page)).not.toBe(before);
});
