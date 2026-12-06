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
  await page.locator('#tool-app input[name="logo"]').setInputFiles(path.resolve('public/img/px-7606041.jpg'));
  await expect.poll(() => dataUrl(page)).not.toBe(before);
});

const pixel = (page: any, x: number, y: number) => page.locator('.bg-canvas').evaluate((c: HTMLCanvasElement, [px, py]: number[]) => Array.from(c.getContext('2d')!.getImageData(px, py, 1, 1).data).slice(0, 3), [x, y]);
const setValue = (page: any, label: string, v: string) => page.locator('#tool-app').getByLabel(new RegExp('^' + label)).evaluate((el: HTMLInputElement, val: string) => { el.value = val; el.dispatchEvent(new Event('input', { bubbles: true })); }, v);

test('your own image can be the background', async ({ page }) => {
  await page.goto('/tools/background-maker/');
  await page.locator('#tool-app').getByRole('radio', { name: 'Image' }).check();
  const before = await dataUrl(page);
  await page.locator('#tool-app input[name="bgimage"]').setInputFiles(path.resolve('public/img/room.jpg'));
  await expect.poll(() => dataUrl(page)).not.toBe(before);
});

test('a solid colour fills the background', async ({ page }) => {
  await page.goto('/tools/background-maker/');
  await page.locator('#tool-app').getByRole('radio', { name: 'Colour' }).check();
  await setValue(page, 'Background colour', '#3366cc');
  expect(await pixel(page, 960, 100)).toEqual([0x33, 0x66, 0xcc]);
});

test('a custom gradient runs between your two colours', async ({ page }) => {
  await page.goto('/tools/background-maker/');
  await page.locator('#tool-app').getByRole('radio', { name: 'Gradient' }).check();
  await setValue(page, 'From', '#ff0000');
  await setValue(page, 'To', '#0000ff');
  await setValue(page, 'Angle', '90');
  const [l, r] = [await pixel(page, 2, 540), await pixel(page, 1917, 540)];
  expect(l[0]).toBeGreaterThan(200); expect(r[2]).toBeGreaterThan(200);
});

test('text turns dark on a light background', async ({ page }) => {
  await page.goto('/tools/background-maker/');
  await page.locator('#tool-app').getByRole('radio', { name: 'Colour' }).check();
  await setValue(page, 'Background colour', '#ffffff');
  await page.locator('#tool-app').getByLabel('Name').fill('MMMMMMMMMM');
  // Look for the darkest pixel along the name's baseline area: it should be dark text, not white.
  const darkest = await page.locator('.bg-canvas').evaluate((c: HTMLCanvasElement) => { const d = c.getContext('2d')!.getImageData(120, 880, 500, 60).data; let m = 255; for (let i = 0; i < d.length; i += 4) m = Math.min(m, d[i]); return m; });
  expect(darkest).toBeLessThan(80);
});
