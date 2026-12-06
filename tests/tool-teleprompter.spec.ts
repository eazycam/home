import { test, expect, type Page } from '@playwright/test';

const scrolled = (page: Page) => page.locator('.tp-scroll').evaluate(el => el.scrollTop);

test('the tool is live', async ({ page }) => {
  await page.goto('/tools/teleprompter/');
  await expect(page.locator('.soon-note')).toHaveCount(0);
  await expect(page.locator('#tool-app .tp')).toBeVisible();
});

test('scrolls when started and stops when paused', async ({ page }) => {
  await page.goto('/tools/teleprompter/');
  const app = page.locator('#tool-app');
  await app.getByLabel('Speed').evaluate((el: HTMLInputElement) => { el.value = '8'; el.dispatchEvent(new Event('input', { bubbles: true })); });
  await app.getByRole('button', { name: 'Start' }).click();
  await page.waitForTimeout(1500);
  const a = await scrolled(page);
  expect(a).toBeGreaterThan(20);
  await app.getByRole('button', { name: 'Pause' }).click();
  const b = await scrolled(page);
  await page.waitForTimeout(800);
  expect(await scrolled(page)).toBe(b);
});

test('space bar starts and pauses', async ({ page }) => {
  await page.goto('/tools/teleprompter/');
  await page.locator('.tp-scroll').focus();
  await page.keyboard.press('Space');
  await expect(page.locator('#tool-app').getByRole('button', { name: 'Pause' })).toBeVisible();
  await page.keyboard.press('Space');
  await expect(page.locator('#tool-app').getByRole('button', { name: 'Start' })).toBeVisible();
});

test('mirror flips the text for a prompter rig', async ({ page }) => {
  await page.goto('/tools/teleprompter/');
  await page.locator('#tool-app').getByLabel('Mirror').check();
  expect(await page.locator('.tp-text').evaluate(el => getComputedStyle(el).transform)).toContain('matrix(-1');
});

test('remembers your script after a reload', async ({ page }) => {
  await page.goto('/tools/teleprompter/');
  await page.locator('#tool-app').getByLabel('Your script').fill('Hello from my test script');
  await page.reload();
  await expect(page.locator('#tool-app').getByLabel('Your script')).toHaveValue('Hello from my test script');
  await expect(page.locator('.tp-text')).toContainText('Hello from my test script');
});

test('first line starts on the reading line', async ({ page }) => {
  await page.goto('/tools/teleprompter/');
  const line = (await page.locator('.tp-line').boundingBox())!;
  const first = (await page.locator('.tp-text p').first().boundingBox())!;
  expect(Math.abs(first.y + first.height / 2 - line.y)).toBeLessThan(40);
});
