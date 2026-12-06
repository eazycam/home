import { test, expect } from '@playwright/test';
import fs from 'node:fs';
import path from 'node:path';

test('cleans up a noisy video and keeps the picture', async ({ page }) => {
  test.setTimeout(90_000);
  await page.goto('/tools/voice-enhancer/');
  const app = page.locator('#tool-app .ve');
  await app.locator('input[type=file]').setInputFiles(path.resolve('tests/fixtures/noisy.mp4'));
  await app.getByRole('button', { name: 'Enhance voice' }).click();
  await expect(app.locator('.ve-status')).toHaveText(/done/i, { timeout: 60_000 });
  const stat = await app.locator('.ve-stat').textContent();
  expect(Number(stat!.match(/(\d+) dB quieter/)![1])).toBeGreaterThanOrEqual(6);
  const [dl] = await Promise.all([page.waitForEvent('download', { timeout: 60_000 }), app.getByRole('button', { name: 'Download video' }).click()]);
  expect(dl.suggestedFilename()).toMatch(/-enhanced\.mp4$/);
  expect(fs.statSync((await dl.path())!).size).toBeGreaterThan(10_000);
});

test('audio files come back as WAV', async ({ page }) => {
  test.setTimeout(90_000);
  await page.goto('/tools/voice-enhancer/');
  const app = page.locator('#tool-app .ve');
  await app.locator('input[type=file]').setInputFiles(path.resolve('tests/fixtures/noisy.mp3'));
  await app.getByRole('button', { name: 'Enhance voice' }).click();
  await expect(app.locator('.ve-status')).toHaveText(/done/i, { timeout: 60_000 });
  await expect(app.getByRole('button', { name: 'Download video' })).toBeHidden();
  const [dl] = await Promise.all([page.waitForEvent('download'), app.getByRole('button', { name: 'Download WAV' }).click()]);
  expect(dl.suggestedFilename()).toMatch(/-enhanced\.wav$/);
  expect(fs.readFileSync((await dl.path())!).subarray(0, 4).toString()).toBe('RIFF');
});

test('rejects a file with no sound', async ({ page }) => {
  await page.goto('/tools/voice-enhancer/');
  await page.locator('#tool-app .ve input[type=file]').setInputFiles(path.resolve('public/img/desk.jpg'));
  await expect(page.locator('#tool-app .tool-msg')).toContainText(/video or audio/i);
});
