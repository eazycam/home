import { test, expect } from '@playwright/test';

test('hub groups 32 tools into 5 sections', async ({ page }) => {
  await page.goto('/tools/');
  await expect(page.locator('.grp')).toHaveCount(5);
  await expect(page.locator('.grp .tcard')).toHaveCount(32);
});

test('hub search narrows the list', async ({ page }) => {
  await page.goto('/tools/');
  await page.locator('#q').fill('teleprompter');
  await expect(page.locator('.grp .tcard:visible')).toHaveCount(1);
});

test('tool page has its heading, data, plans and related tools', async ({ page }) => {
  await page.goto('/tools/eye-contact/');
  await expect(page.locator('h1')).toHaveCount(1);
  await expect(page.locator('h1')).toHaveText('Eye Contact Fix');
  const ld = await page.locator('script[type="application/ld+json"]').textContent();
  for (const t of ['WebApplication', 'FAQPage', 'BreadcrumbList']) expect(ld).toContain(`"@type":"${t}"`);
  await expect(page.locator('.soon-note')).toContainText('Coming soon');
  const pro = page.locator('.pro-card button');
  await expect(pro).toBeDisabled();
  await expect(pro).toHaveText('Pro coming soon');
  await expect(page.locator('.plan:not(.pro-card) li').first()).toContainText('Limit set soon');
  await expect(page.locator('[data-related] .tcard')).toHaveCount(3);
});

test('hub works without JavaScript', async ({ browser }) => {
  const ctx = await browser.newContext({ javaScriptEnabled: false });
  const page = await ctx.newPage();
  await page.goto('/tools/');
  await expect(page.locator('.grp .tcard')).toHaveCount(32);
  await expect(page.locator('.grp .tcard').first()).toBeVisible();
  await ctx.close();
});
