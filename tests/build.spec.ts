import { test, expect } from '@playwright/test';

test('home responds', async ({ request }) => {
  expect((await request.get('/')).status()).toBe(200);
});

test('stats file is served with a numeric total', async ({ request }) => {
  const res = await request.get('/stats.json');
  expect(res.status()).toBe(200);
  expect(typeof (await res.json()).total).toBe('number');
});

test('app-ads.txt is still served', async ({ request }) => {
  expect((await request.get('/app-ads.txt')).status()).toBe(200);
});
