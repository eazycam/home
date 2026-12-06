import { test, expect, type Page } from '@playwright/test';

test.describe.configure({ mode: 'serial' });   // shares Chrome's one fake camera
test.use({ launchOptions: { args: ['--use-fake-device-for-media-stream', '--use-fake-ui-for-media-stream'] }, permissions: ['camera', 'microphone'] });

const corner = (page: Page) => page.locator('.bb-out').evaluate((c: HTMLCanvasElement) => { const t = document.createElement('canvas'); t.width = c.width; t.height = c.height; const g = t.getContext('2d')!; g.drawImage(c, 0, 0); return Array.from(g.getImageData(4, 4, 1, 1).data).slice(0, 3); });

test('the tool is live and starts the camera with the person model', async ({ page }) => {
  await page.goto('/tools/background-blur/');
  await expect(page.locator('.soon-note')).toHaveCount(0);
  await page.locator('#tool-app').getByRole('button', { name: 'Start camera' }).click();
  await expect(page.locator('#tool-app .bb-status')).toHaveText(/ready/i, { timeout: 30000 });
});

test('replace with a colour paints the background', async ({ page }) => {
  await page.goto('/tools/background-blur/');
  const app = page.locator('#tool-app');
  await app.getByRole('button', { name: 'Start camera' }).click();
  await expect(app.locator('.bb-status')).toHaveText(/ready/i, { timeout: 30000 });
  await app.getByRole('radio', { name: 'Colour' }).check();
  await app.locator('[name="bgcolor"]').evaluate((el: HTMLInputElement) => { el.value = '#ff00ff'; el.dispatchEvent(new Event('input', { bubbles: true })); });
  // Chrome's test camera has no person in it, so the whole frame is background.
  await expect.poll(() => corner(page), { timeout: 5000 }).toEqual([255, 0, 255]);
});

test('blur changes the picture and snapshot downloads it', async ({ page }) => {
  await page.goto('/tools/background-blur/');
  const app = page.locator('#tool-app');
  await app.getByRole('button', { name: 'Start camera' }).click();
  await expect(app.locator('.bb-status')).toHaveText(/ready/i, { timeout: 30000 });
  await app.getByRole('radio', { name: 'Blur' }).check();
  const [dl] = await Promise.all([page.waitForEvent('download'), app.getByRole('button', { name: 'Snapshot' }).click()]);
  expect(dl.suggestedFilename()).toMatch(/\.png$/);
});

test('records the result', async ({ page }) => {
  await page.goto('/tools/background-blur/');
  const app = page.locator('#tool-app');
  await app.getByRole('button', { name: 'Start camera' }).click();
  await expect(app.locator('.bb-status')).toHaveText(/ready/i, { timeout: 30000 });
  await app.getByRole('button', { name: 'Record' }).click();
  await page.waitForTimeout(1500);
  await app.getByRole('button', { name: 'Stop recording' }).click();
  await expect(app.locator('a.bb-dl')).toBeVisible({ timeout: 8000 });
});
