import { test, expect } from '@playwright/test';
import { readFileSync } from 'node:fs';

const PAGES: [string, string][] = [['/privacy/', 'Privacy Policy'], ['/terms/', 'Terms of Service'], ['/contact/', 'Get in Touch'], ['/faq/', 'Frequently asked questions'], ['/success/', 'Message sent']];

for (const [path, h1] of PAGES) {
  test(`${path} is served with its heading`, async ({ page }) => {
    const res = await page.goto(path);
    expect(res!.status()).toBe(200);
    await expect(page.locator('h1')).toContainText(h1);
  });
}

test('contact form still posts to Web3Forms with the same key', async ({ page }) => {
  await page.goto('/contact/');
  await expect(page.locator('form input[name="access_key"]')).toHaveValue('1588f3d7-48cf-4586-a86d-c1649a8bd053');
});

test('old .html addresses redirect to the new pages', () => {
  const rules = readFileSync('public/_redirects', 'utf8');
  for (const p of ['privacy', 'terms', 'contact', 'faq', 'success']) expect(rules).toContain(`/${p}.html /${p}/ 301`);
});
