import { test, expect } from '@playwright/test';

test('the tool is live', async ({ page }) => {
  await page.goto('/tools/scene-switcher/');
  await expect(page.locator('.soon-note')).toHaveCount(0);
  await expect(page.locator('#tool-app .ss')).toBeVisible();
});

test('the countdown runs once started', async ({ page }) => {
  await page.goto('/tools/scene-switcher/');
  const app = page.locator('#tool-app');
  await app.getByRole('button', { name: '1 min' }).click();
  await app.getByRole('button', { name: 'Start countdown' }).click();
  await expect(app.locator('.ss-stage .ss-count')).toHaveText(/^00:5\d$/, { timeout: 3000 });
});

test('number keys switch scenes', async ({ page }) => {
  await page.goto('/tools/scene-switcher/');
  await page.locator('.ss-stage').scrollIntoViewIfNeeded();
  await page.keyboard.press('2');
  await expect(page.locator('.ss-stage .ss-scene')).toHaveAttribute('data-scene', 'brb');
  await page.keyboard.press('4');
  await expect(page.locator('.ss-stage .ss-scene')).toHaveAttribute('data-scene', 'ending');
});

test('the output window follows scene changes', async ({ page, context }) => {
  await page.goto('/tools/scene-switcher/');
  const [out] = await Promise.all([context.waitForEvent('page'), page.locator('#tool-app').getByRole('button', { name: 'Open output window' }).click()]);
  await out.waitForLoadState();
  await expect(out.locator('nav.nav, header.nav')).toHaveCount(0);
  await page.locator('#tool-app').getByRole('button', { name: /Be right back/ }).click();
  await expect(out.locator('.ss-scene')).toHaveAttribute('data-scene', 'brb');
});

test('an OBS link shows a scene on its own', async ({ page }) => {
  await page.goto('/scene-output/?scene=ending&title=Thanks%20for%20watching');
  await expect(page.locator('.ss-scene')).toHaveAttribute('data-scene', 'ending');
  await expect(page.locator('.ss-scene')).toContainText('Thanks for watching');
  await expect(page.locator('meta[name=robots]')).toHaveAttribute('content', /noindex/);
});
