import { test, expect, type Page } from '@playwright/test';
import { readFileSync } from 'node:fs';

test.describe.configure({ mode: 'serial' });   // the tests share Chrome's one fake camera
test.use({ launchOptions: { args: ['--use-fake-device-for-media-stream', '--use-fake-ui-for-media-stream'] }, permissions: ['camera', 'microphone'] });

const litPixels = (page: Page, sel: string) => page.locator(sel).evaluate((c: HTMLCanvasElement) => {
  const t = document.createElement('canvas'); t.width = 40; t.height = 40; const g = t.getContext('2d')!; g.drawImage(c, 0, 0, 40, 40);
  const d = g.getImageData(0, 0, 40, 40).data; let n = 0; for (let i = 0; i < d.length; i += 4) if (d[i] + d[i + 1] + d[i + 2] > 60) n++; return n;
});

/* ---------- Multi-angle Recorder ---------- */
test('multi-angle: live, lists cameras and records each one', async ({ page }) => {
  await page.goto('/tools/multi-angle/');
  await expect(page.locator('.soon-note')).toHaveCount(0);
  const app = page.locator('#tool-app');
  await app.getByRole('button', { name: 'Show my cameras' }).click();
  await expect(app.locator('.ma-cam input[type=checkbox]').first()).toBeChecked();
  await expect(app.locator('.ma-tile video').first()).toBeVisible();
  await app.getByRole('button', { name: 'Start recording' }).click();
  await expect(app.locator('.ma-timer')).toHaveText(/00:0[1-9]/, { timeout: 8000 });
  await app.getByRole('button', { name: 'Stop' }).click();
  await expect(app.locator('.ma-files a[download]').first()).toBeVisible({ timeout: 8000 });
});

test('multi-angle: explains a blocked camera', async ({ browser }) => {
  const ctx = await browser.newContext();
  const page = await ctx.newPage();
  await page.addInitScript(() => { navigator.mediaDevices.getUserMedia = () => Promise.reject(new DOMException('x', 'NotAllowedError')); });
  await page.goto('/tools/multi-angle/');
  await page.locator('#tool-app').getByRole('button', { name: 'Show my cameras' }).click();
  await expect(page.locator('#tool-app .tool-msg')).toContainText(/allow/i);
  await ctx.close();
});

/* ---------- Overhead Hands Cam ---------- */
test('overhead cam: straightened view renders and follows the corners', async ({ page }) => {
  await page.goto('/tools/overhead-cam/');
  await expect(page.locator('.soon-note')).toHaveCount(0);
  const app = page.locator('#tool-app');
  await app.getByRole('button', { name: 'Start camera' }).click();
  await expect.poll(() => litPixels(page, '.warp-out'), { timeout: 6000 }).toBeGreaterThan(100);
  const before = await page.locator('.warp-out').evaluate((c: HTMLCanvasElement) => c.toDataURL());
  const h = app.locator('.warp-h').first(); const b = (await h.boundingBox())!;
  await page.mouse.move(b.x + b.width / 2, b.y + b.height / 2); await page.mouse.down(); await page.mouse.move(b.x + 80, b.y + 60, { steps: 5 }); await page.mouse.up();
  await expect.poll(() => page.locator('.warp-out').evaluate((c: HTMLCanvasElement) => c.toDataURL())).not.toBe(before);
});

test('overhead cam: rotate turns the output and snapshot downloads a PNG', async ({ page }) => {
  await page.goto('/tools/overhead-cam/');
  const app = page.locator('#tool-app');
  await app.getByRole('button', { name: 'Start camera' }).click();
  const size = () => page.locator('.warp-out').evaluate((c: HTMLCanvasElement) => [c.width, c.height]);
  const [w, h] = await size();
  await app.getByRole('button', { name: 'Rotate' }).click();
  expect(await size()).toEqual([h, w]);
  const [dl] = await Promise.all([page.waitForEvent('download'), app.getByRole('button', { name: 'Snapshot' }).click()]);
  expect(dl.suggestedFilename()).toMatch(/\.png$/);
});

/* ---------- Phone Document Camera ---------- */
test('document camera: black & white scan, capture pages, export a PDF', async ({ page }) => {
  await page.goto('/tools/document-camera/');
  await expect(page.locator('.soon-note')).toHaveCount(0);
  const app = page.locator('#tool-app');
  await app.getByRole('button', { name: 'Start camera' }).click();
  await app.getByRole('radio', { name: 'Black & white' }).check();
  await page.waitForTimeout(500);
  const grey = await page.locator('.warp-out').evaluate((c: HTMLCanvasElement) => { const t = document.createElement('canvas'); t.width = 20; t.height = 20; const g = t.getContext('2d')!; g.drawImage(c, 0, 0, 20, 20); const d = g.getImageData(0, 0, 20, 20).data; for (let i = 0; i < d.length; i += 4) if (Math.abs(d[i] - d[i + 1]) > 8 || Math.abs(d[i] - d[i + 2]) > 8) return false; return true; });
  expect(grey).toBe(true);
  await app.getByRole('button', { name: 'Capture page' }).click();
  await app.getByRole('button', { name: 'Capture page' }).click();
  await expect(app.locator('.dc-page')).toHaveCount(2);
  const [dl] = await Promise.all([page.waitForEvent('download'), app.getByRole('button', { name: /Download PDF/ }).click()]);
  expect(dl.suggestedFilename()).toMatch(/\.pdf$/);
  const file = readFileSync((await dl.path())!);
  expect(file.subarray(0, 5).toString()).toBe('%PDF-');
  expect(file.toString('latin1')).toContain('/Count 2');
});
