import { test, expect } from '@playwright/test';
import fs from 'node:fs';
import path from 'node:path';

const SPEECH = path.resolve('tests/fixtures/speech.mp4');

test('transcribes speech into timed captions and exports SRT', async ({ page }) => {
  test.setTimeout(180_000);
  await page.goto('/tools/auto-subtitles/');
  const app = page.locator('#tool-app .as');
  await app.getByRole('radio', { name: /Fast/ }).check();
  await app.locator('input[type=file]').setInputFiles(SPEECH);
  await app.getByRole('button', { name: 'Make subtitles' }).click();
  await expect(app.locator('.as-status')).toHaveText(/done/i, { timeout: 160_000 });
  await expect(app.locator('.as-lines')).toContainText(/welcome/i);
  const [dl] = await Promise.all([page.waitForEvent('download'), app.getByRole('button', { name: 'SRT' }).click()]);
  expect(dl.suggestedFilename()).toMatch(/\.srt$/);
  const srt = fs.readFileSync((await dl.path())!, 'utf8');
  expect(srt).toMatch(/^1\r?\n00:00:\d\d,\d{3} --> 00:00:\d\d,\d{3}/);
  expect(srt.toLowerCase()).toContain('subtitles');
  const [vid] = await Promise.all([page.waitForEvent('download', { timeout: 60_000 }), app.getByRole('button', { name: 'Video with captions' }).click()]);
  expect(vid.suggestedFilename()).toMatch(/-subtitled\.mp4$/);
  expect(fs.statSync((await vid.path())!).size).toBeGreaterThan(10_000);
});

test('caption text can be edited before export', async ({ page }) => {
  test.setTimeout(180_000);
  await page.goto('/tools/auto-subtitles/');
  const app = page.locator('#tool-app .as');
  await app.getByRole('radio', { name: /Fast/ }).check();
  await app.locator('input[type=file]').setInputFiles(SPEECH);
  await app.getByRole('button', { name: 'Make subtitles' }).click();
  await expect(app.locator('.as-status')).toHaveText(/done/i, { timeout: 160_000 });
  await app.locator('.as-lines textarea').first().fill('Edited first line');
  const [dl] = await Promise.all([page.waitForEvent('download'), app.getByRole('button', { name: 'VTT' }).click()]);
  const vtt = fs.readFileSync((await dl.path())!, 'utf8');
  expect(vtt.startsWith('WEBVTT')).toBe(true);
  expect(vtt).toContain('Edited first line');
});

test('rejects a file with no audio or video', async ({ page }) => {
  await page.goto('/tools/auto-subtitles/');
  await page.locator('#tool-app .as input[type=file]').setInputFiles(path.resolve('public/img/desk.jpg'));
  await expect(page.locator('#tool-app .tool-msg')).toContainText(/video or audio/i);
});
