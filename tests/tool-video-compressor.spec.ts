import { test, expect } from '@playwright/test';
import fs from 'node:fs';
import path from 'node:path';

const FIXTURE = path.resolve('tests/fixtures/big.mp4');
const ORIGINAL = fs.statSync(FIXTURE).size;

test('compresses a video with one tap and offers a smaller MP4', async ({ page }) => {
  test.setTimeout(90_000);
  await page.goto('/tools/video-compressor/');
  const app = page.locator('#tool-app .vc');
  await app.locator('input[type=file]').setInputFiles(FIXTURE);
  await expect(app.locator('.vc-info')).toContainText('0:03');
  await app.getByRole('button', { name: 'Compress video' }).click();
  await expect(app.locator('.vc-status')).toHaveText(/done/i, { timeout: 60_000 });
  await expect(app.locator('.vc-result')).toContainText(/smaller/i);
  const [dl] = await Promise.all([page.waitForEvent('download'), app.getByRole('button', { name: /Download/ }).click()]);
  expect(dl.suggestedFilename()).toMatch(/\.mp4$/);
  const size = fs.statSync((await dl.path())!).size;
  expect(size).toBeGreaterThan(10_000);
  expect(size).toBeLessThan(ORIGINAL * 0.6);
});

test('fit-to-size keeps the file under the chosen limit', async ({ page }) => {
  test.setTimeout(90_000);
  await page.goto('/tools/video-compressor/');
  const app = page.locator('#tool-app .vc');
  await app.locator('input[type=file]').setInputFiles(FIXTURE);
  await app.getByRole('radio', { name: 'Fit a file size' }).check();
  await app.locator('input[name="mb"]').fill('0.5');
  await app.getByRole('button', { name: 'Compress video' }).click();
  await expect(app.locator('.vc-status')).toHaveText(/done/i, { timeout: 60_000 });
  const [dl] = await Promise.all([page.waitForEvent('download'), app.getByRole('button', { name: /Download/ }).click()]);
  expect(fs.statSync((await dl.path())!).size).toBeLessThan(0.5 * 1024 * 1024);
});

test('rejects a file that is not a video', async ({ page }) => {
  await page.goto('/tools/video-compressor/');
  const app = page.locator('#tool-app .vc');
  await app.locator('input[type=file]').setInputFiles(path.resolve('public/img/desk.jpg'));
  await expect(app.locator('.tool-msg')).toContainText(/video/i);
});
