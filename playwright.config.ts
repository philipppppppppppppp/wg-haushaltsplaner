import { defineConfig, devices } from '@playwright/test';

/*
 * E2E gegen den Produktions-Build ("npm run test:e2e" baut vorher) mit eigener, frischer Datenbank
 * in e2e/.tmp (siehe e2e/server.mjs).
 * Browser: der von Playwright installierte Chromium (PLAYWRIGHT_BROWSERS_PATH wird beachtet),
 * lokal alternativ ein eigener Browser über CHROME_PATH.
 */
const port = Number(process.env.E2E_PORT ?? 4310);
const executablePath = process.env.CHROME_PATH;

export default defineConfig({
  testDir: './e2e',
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 1 : 0,
  fullyParallel: true,
  reporter: process.env.CI ? [['list'], ['html', { open: 'never' }]] : 'list',
  use: {
    baseURL: `http://localhost:${port}`,
    locale: 'de-DE',
    timezoneId: 'Europe/Berlin',
    trace: 'retain-on-failure',
    contextOptions: { reducedMotion: 'reduce' },
    launchOptions: executablePath ? { executablePath } : {},
  },
  projects: [
    { name: 'desktop', use: { ...devices['Desktop Chrome'] } },
    // Am Handy laufen die Hauptabläufe; die Breiten prüft darstellung.spec.ts selbst.
    { name: 'handy', use: { ...devices['Pixel 7'] }, grep: /@handy/ },
  ],
  webServer: {
    command: 'node e2e/server.mjs',
    url: `http://localhost:${port}/api/health`,
    reuseExistingServer: false,
    env: {
      NODE_ENV: 'test',
      HOST: '127.0.0.1',
      PORT: String(port),
      RATE_LIMIT_DISABLED: 'true',
      LOG_LEVEL: 'warn',
    },
  },
});
