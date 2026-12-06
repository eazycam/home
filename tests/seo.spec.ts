import { test, expect } from '@playwright/test';

test('llms.txt lists every tool', async ({ request }) => {
  const txt = await (await request.get('/llms.txt')).text();
  expect((txt.match(/https:\/\/eazycam\.app\/tools\/[a-z0-9-]+\//g) || []).length).toBe(32);
});

test('robots.txt points at the sitemap', async ({ request }) => {
  expect(await (await request.get('/robots.txt')).text()).toContain('https://eazycam.app/sitemap-index.xml');
  expect((await request.get('/sitemap-index.xml')).status()).toBe(200);
});

test('OBS output pages stay out of the sitemap', async ({ request }) => {
  const xml = await (await request.get('/sitemap-0.xml')).text();
  expect(xml).toContain('/tools/obs-overlays/');
  expect(xml).not.toContain('/overlay/');
  expect(xml).not.toContain('/scene-output/');
});
