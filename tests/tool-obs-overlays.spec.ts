import { test, expect } from '@playwright/test';

test('the tool is live', async ({ page }) => {
  await page.goto('/tools/obs-overlays/');
  await expect(page.locator('.soon-note')).toHaveCount(0);
  await expect(page.locator('#tool-app .ov')).toBeVisible();
});

test('editing the name updates the preview and the OBS link', async ({ page }) => {
  await page.goto('/tools/obs-overlays/');
  const app = page.locator('#tool-app');
  await app.getByLabel('Name').fill('Kabir Plays');
  await expect(app.locator('.ov-preview')).toContainText('Kabir Plays');
  await expect(app.locator('.ov-url')).toHaveValue(/\/overlay\/\?.*name=Kabir\+Plays/);
});

test('every overlay type renders', async ({ page }) => {
  await page.goto('/tools/obs-overlays/');
  for (const t of ['Lower third', 'Camera frame', 'Live badge', 'Social handles']) {
    await page.locator('#tool-app').getByRole('radio', { name: t }).check();
    await expect(page.locator('#tool-app .ov-preview .ovl')).toBeVisible();
  }
});

test('the overlay link renders on a transparent page for OBS', async ({ page }) => {
  await page.goto('/overlay/?type=lower&name=Kabir%20Plays&title=Ranked%20grind&color=%231EA73F');
  await expect(page.locator('.ovl')).toContainText('Kabir Plays');
  expect(await page.evaluate(() => getComputedStyle(document.body).backgroundColor)).toBe('rgba(0, 0, 0, 0)');
  await expect(page.locator('header.nav')).toHaveCount(0);
  await expect(page.locator('meta[name=robots]')).toHaveAttribute('content', /noindex/);
});
