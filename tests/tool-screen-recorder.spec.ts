import { test, expect } from '@playwright/test';

test.describe.configure({ mode: 'serial' });   // the tests share Chrome's one fake camera
test.use({ launchOptions: { args: ['--use-fake-device-for-media-stream', '--use-fake-ui-for-media-stream', '--auto-select-desktop-capture-source=Entire screen', '--enable-usermedia-screen-capturing'] }, permissions: ['camera', 'microphone'] });

test('the tool is live, not "coming soon"', async ({ page }) => {
  await page.goto('/tools/screen-recorder/');
  await expect(page.locator('.soon-note')).toHaveCount(0);
  await expect(page.locator('#tool-app .sr')).toBeVisible();
});

test('records camera only and offers a download', async ({ page }) => {
  await page.goto('/tools/screen-recorder/');
  const app = page.locator('#tool-app');
  await app.getByLabel('Screen').uncheck();
  await app.getByRole('button', { name: 'Start recording' }).click();
  await expect(app.locator('.sr-timer')).toHaveText(/00:0[1-9]/, { timeout: 8000 });
  await app.getByRole('button', { name: 'Stop' }).click();
  const dl = app.getByRole('link', { name: /Download/ });
  await expect(dl).toBeVisible({ timeout: 8000 });
  expect(await dl.getAttribute('href')).toMatch(/^blob:/);
  expect(await app.locator('video.sr-result').evaluate((v: HTMLVideoElement) => v.src)).toMatch(/^blob:/);
});

test('records the screen with the camera bubble', async ({ page }) => {
  await page.goto('/tools/screen-recorder/');
  const app = page.locator('#tool-app');
  await app.getByRole('button', { name: 'Start recording' }).click();
  await expect(app.locator('.sr-timer')).toHaveText(/00:0[1-9]/, { timeout: 8000 });
  await app.getByRole('button', { name: 'Stop' }).click();
  await expect(app.getByRole('link', { name: /Download/ })).toBeVisible({ timeout: 8000 });
});

test('explains a blocked camera instead of failing silently', async ({ browser }) => {
  const ctx = await browser.newContext({ permissions: [] });
  const page = await ctx.newPage();
  await page.addInitScript(() => { navigator.mediaDevices.getUserMedia = () => Promise.reject(new DOMException('denied', 'NotAllowedError')); navigator.mediaDevices.getDisplayMedia = () => Promise.reject(new DOMException('denied', 'NotAllowedError')); });
  await page.goto('/tools/screen-recorder/');
  await page.locator('#tool-app').getByRole('button', { name: 'Start recording' }).click();
  await expect(page.locator('#tool-app .sr-msg')).toContainText(/allow/i);
  await ctx.close();
});

test('only the right buttons show at each step', async ({ page }) => {
  await page.goto('/tools/screen-recorder/');
  const app = page.locator('#tool-app');
  await expect(app.getByRole('button', { name: 'Stop' })).toBeHidden();
  await expect(app.locator('.sr-empty')).toBeVisible();
  await app.getByLabel('Screen').uncheck();
  await app.getByRole('button', { name: 'Start recording' }).click();
  await expect(app.getByRole('button', { name: 'Start recording' })).toBeHidden();
  await expect(app.locator('.sr-empty')).toBeHidden();
  await app.getByRole('button', { name: 'Stop' }).click();
  await expect(app.getByRole('link', { name: /Download/ })).toBeVisible();
  for (const name of ['Start recording', 'Pause', 'Stop']) await expect(app.getByRole('button', { name })).toBeHidden();
});
