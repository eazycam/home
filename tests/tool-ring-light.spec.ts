import { test, expect, type Page } from '@playwright/test';

const setRange = (page: Page, label: string, v: number) => page.locator('#tool-app').getByLabel(label).evaluate((el: HTMLInputElement, val) => { el.value = String(val); el.dispatchEvent(new Event('input', { bubbles: true })); }, v);
const lightRGB = (page: Page) => page.locator('.rl-light').evaluate(el => getComputedStyle(el).getPropertyValue('--rl-color').trim());

test('the tool is live', async ({ page }) => {
  await page.goto('/tools/ring-light/');
  await expect(page.locator('.soon-note')).toHaveCount(0);
  await expect(page.locator('#tool-app .rl')).toBeVisible();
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

test('brightness dims the light', async ({ page }) => {
  await page.goto('/tools/ring-light/');
  await setRange(page, 'Brightness', 40);
  await expect(page.locator('.rl-light')).toHaveCSS('opacity', '0.4');
});

test('shapes switch between ring, soft panel and edge light', async ({ page }) => {
  await page.goto('/tools/ring-light/');
  for (const s of ['Soft panel', 'Edge light', 'Ring']) {
    await page.locator('#tool-app').getByRole('radio', { name: s }).check();
    await expect(page.locator('.rl-light')).toHaveAttribute('data-shape', s.toLowerCase().split(' ')[0]);
  }
});

test('remembers settings', async ({ page }) => {
  await page.goto('/tools/ring-light/');
  await setRange(page, 'Brightness', 55);
  await page.reload();
  await expect(page.locator('#tool-app').getByLabel('Brightness')).toHaveValue('55');
});

test('full screen fills the screen with light', async ({ page }) => {
  await page.goto('/tools/ring-light/');
  await page.locator('#tool-app').getByRole('button', { name: 'Full screen' }).click();
  await expect.poll(() => page.evaluate(() => document.fullscreenElement?.className || '')).toContain('rl-light');
});

test('edge light and ring are actually drawn inside the preview', async ({ page }) => {
  await page.goto('/tools/ring-light/');
  const app = page.locator('#tool-app');
  await app.getByRole('radio', { name: 'Edge light' }).check();
  expect(await page.locator('.rl-light').evaluate(el => getComputedStyle(el, '::before').boxShadow)).not.toBe('none');
  await app.getByRole('radio', { name: 'Ring' }).check();
  const fits = await page.locator('.rl-light').evaluate(el => {
    const box = el.getBoundingClientRect(), ring = parseFloat(getComputedStyle(el, '::before').height);
    return ring <= box.height;
  });
  expect(fits).toBe(true);
});
