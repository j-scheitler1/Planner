import { defineConfig } from '@playwright/test';

const PARALLEL_SERVERS = 4;

export default defineConfig({
  testDir: 'tests/e2e',
  fullyParallel: true,
  workers: PARALLEL_SERVERS,
  timeout: 45_000,
  use: {
    channel: 'chrome',
    viewport: { width: 1440, height: 900 },
    screenshot: 'only-on-failure',
  },
});
