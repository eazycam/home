import { defineConfig } from '@playwright/test';

export default defineConfig({
  testDir: 'tests',
  timeout: 30_000,
  use: { baseURL: 'http://localhost:4321', channel: 'chrome' },
  webServer: { command: 'npm run build && npx astro preview --port 4321', port: 4321, reuseExistingServer: !process.env.CI, timeout: 180_000 },
});
