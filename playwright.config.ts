import { defineConfig } from '@playwright/test';

const baseURL = 'http://127.0.0.1:3100';
const requestedBrowser = process.env.PLAYWRIGHT_BROWSER;
const browserName = requestedBrowser === 'firefox' || requestedBrowser === 'webkit' ? requestedBrowser : 'chromium';

export default defineConfig({
  testDir: './tests',
  workers: process.env.CI ? 1 : 2,
  use: {
    baseURL,
    browserName,
    channel: browserName === 'chromium' ? process.env.PLAYWRIGHT_CHANNEL || undefined : undefined,
    trace: 'retain-on-failure',
  },
  webServer: {
    command: 'npm run start -- --hostname 127.0.0.1 --port 3100',
    url: baseURL,
    timeout: 60_000,
  },
});
