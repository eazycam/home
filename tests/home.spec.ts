import { test, expect } from '@playwright/test';

const FIRESTORE = /firestore\.googleapis\.com/;

test('numbers show live data', async ({ page }) => {
  await page.goto('/');
  const band = page.locator('#numbers');
  await band.scrollIntoViewIfNeeded();
  await expect(band).toBeVisible();
  await expect(band.locator('.num-grid > div').first()).toContainText('installs');
  await expect(band.locator('[data-to]').first()).toHaveText(/^\d{1,3}(,\d{3})+$/, { timeout: 5000 });
});

test('numbers stay hidden when data fails', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', e => errors.push(e.message));
  await page.route('**/stats.json', r => r.fulfill({ status: 500 }));
  await page.route(FIRESTORE, r => r.fulfill({ status: 500 }));
  await page.goto('/');
  await page.waitForTimeout(1500);
  await expect(page.locator('#numbers')).toBeHidden();
  expect(errors).toEqual([]);
});

test('compare drags with a mouse', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto('/');
  const cmp = page.locator('#compare');
  await cmp.scrollIntoViewIfNeeded();
  await page.waitForTimeout(1800); // first-view nudge finishes
  const b = (await cmp.boundingBox())!;
  await page.mouse.move(b.x + b.width * 0.5, b.y + b.height / 2);
  await page.mouse.down();
  await page.mouse.move(b.x + b.width * 0.2, b.y + b.height / 2, { steps: 8 });
  await page.mouse.up();
  const x = parseFloat(await cmp.evaluate(el => getComputedStyle(el).getPropertyValue('--x')));
  expect(x).toBeGreaterThan(17); expect(x).toBeLessThan(23);
});

test('compare lets the page scroll on touch', async ({ browser }) => {
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });
  const page = await ctx.newPage();
  await page.goto('/');
  await page.locator('#compare').scrollIntoViewIfNeeded();
  await page.waitForTimeout(1800);
  const b = (await page.locator('#compare').boundingBox())!;
  const before = await page.evaluate(() => scrollY);
  const cdp = await ctx.newCDPSession(page);
  const x = b.x + b.width / 2, y = b.y + b.height / 2;
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x, y: y + 60 }] });
  for (let i = 1; i <= 10; i++) await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x, y: y + 60 - i * 18 }] });
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
  await page.waitForTimeout(600);
  expect(await page.evaluate(() => scrollY)).toBeGreaterThan(before + 50);
  await ctx.close();
});

test('moments wait until they are on screen', async ({ page }) => {
  await page.goto('/');
  await page.waitForTimeout(6000);
  const active = () => page.locator('.mitem').evaluateAll(els => els.findIndex(e => e.classList.contains('on')));
  expect(await active()).toBe(0);
  await page.locator('#moments').scrollIntoViewIfNeeded();
  await page.waitForTimeout(6000);
  expect(await active()).toBe(1);
});

test('hero and scenes fit a 360px phone', async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 800 });
  await page.goto('/');
  await page.waitForTimeout(500);
  expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)).toBe(0);
});
