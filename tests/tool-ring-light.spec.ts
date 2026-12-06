import { test, expect, type Page } from '@playwright/test';

test.describe.configure({ mode: 'serial' });   // shares Chrome's one fake camera
test.use({ launchOptions: { args: ['--use-fake-device-for-media-stream', '--use-fake-ui-for-media-stream'] }, permissions: ['camera'] });

const setRange = (page: Page, label: string, v: number) => page.locator('#tool-app').getByLabel(label).evaluate((el: HTMLInputElement, val) => { el.value = String(val); el.dispatchEvent(new Event('input', { bubbles: true })); }, v);
const lightRGB = (page: Page) => page.locator('.rl-light').evaluate(el => getComputedStyle(el).getPropertyValue('--rl-color').trim());

test('the tool is live', async ({ page }) => {
  await page.goto('/tools/ring-light/');
  await expect(page.locator('.soon-note')).toHaveCount(0);
  await expect(page.locator('#tool-app .rl')).toBeVisible();
});

test('one tap turns on a full-screen, full-brightness white light', async ({ page }) => {
  await page.evaluate(() => localStorage.clear()).catch(() => {});
  await page.goto('/tools/ring-light/');
  await page.locator('#tool-app').getByRole('button', { name: 'Turn on light' }).click();
  await expect.poll(() => page.evaluate(() => document.fullscreenElement?.className || '')).toContain('rl-light');
  await expect(page.locator('.rl-light')).toHaveAttribute('data-shape', 'soft');
  await expect(page.locator('.rl-light')).toHaveCSS('opacity', '1');
});

test('warm light is warmer than daylight', async ({ page }) => {
  await page.goto('/tools/ring-light/');
  await setRange(page, 'Warmth', 2700);
  const [wr, , wb] = (await lightRGB(page)).match(/\d+/g)!.map(Number);
  await setRange(page, 'Warmth', 6500);
  const [dr, , db] = (await lightRGB(page)).match(/\d+/g)!.map(Number);
  expect(wr - wb).toBeGreaterThan(80);
  expect(Math.abs(dr - db)).toBeLessThan(30);
});

test('shapes switch between soft panel, ring and edge light', async ({ page }) => {
  await page.goto('/tools/ring-light/');
  for (const s of ['Ring', 'Edge light', 'Soft panel']) {
    await page.locator('#tool-app').getByRole('radio', { name: s }).check();
    await expect(page.locator('.rl-light')).toHaveAttribute('data-shape', s.toLowerCase().split(' ')[0]);
  }
});

test('a QR code opens the light on another phone or tablet', async ({ page }) => {
  await page.goto('/tools/ring-light/');
  const qr = page.locator('#tool-app .rl-qr svg');
  await expect(qr).toBeVisible();
  await expect(page.locator('#tool-app .rl-qr')).toHaveAttribute('data-url', /\/tools\/ring-light\/\?light=on$/);
});

test('opening the QR link offers a one-tap start', async ({ page }) => {
  await page.goto('/tools/ring-light/?light=on');
  await expect(page.locator('.rl-tapstart')).toBeVisible();
  await page.locator('.rl-tapstart').click();
  await expect.poll(() => page.evaluate(() => document.fullscreenElement?.className || '')).toContain('rl-light');
});

test('check my lighting shows the camera and a brightness reading', async ({ page }) => {
  await page.goto('/tools/ring-light/');
  await page.locator('#tool-app').getByRole('button', { name: 'Check my lighting' }).click();
  await expect(page.locator('.rl-cam video')).toBeVisible();
  await expect(page.locator('.rl-meter')).toHaveText(/\d+%/, { timeout: 5000 });
});

test('remembers settings', async ({ page }) => {
  await page.goto('/tools/ring-light/');
  await setRange(page, 'Warmth', 3500);
  await page.reload();
  await expect(page.locator('#tool-app').getByLabel('Warmth')).toHaveValue('3500');
});
