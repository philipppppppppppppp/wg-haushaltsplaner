import { defineConfig, devices } from '@playwright/test';

/*
 * E2E gegen den Produktions-Build (vorher "npm run build") mit eigener, frischer Datenbank.
 * Browser: der von Playwright installierte Chromium (PLAYWRIGHT_BROWSERS_PATH wird beachtet),
 * lokal alternativ ein eigener Browser über CHROME_PATH.
 */
const port = Number(process.env.E2E_PORT ?? 4310);
const executablePath = process.env.CHROME_PATH;

export default defineConfig({
  testDir: './e2e',
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 1 : 0,
  workers: 1,
  reporter: process.env.CI ? [['list'], ['html', { open: 'never' }]] : 'list',
  use: {
    baseURL: `http://localhost:${port}`,
    locale: 'de-DE',
    timezoneId: 'Europe/Berlin',
    trace: 'retain-on-failure',
    launchOptions: executablePath ? { executablePath } : {},
  },
  projects: [
    { name: 'desktop', use: { ...devices['Desktop Chrome'] } },
    { name: 'handy', use: { ...devices['Pixel 7'] } },
  ],
  webServer: {
    command: `node -e "require('fs').rmSync('e2e/.tmp',{recursive:true,force:true})" && node server/dist/index.js`,
    url: `http://localhost:${port}/api/health`,
    reuseExistingServer: false,
    env: {
      NODE_ENV: 'test',
      HOST: '127.0.0.1',
      PORT: String(port),
      DB_PATH: 'e2e/.tmp/e2e.db',
      LOG_LEVEL: 'warn',
      CLIENT_DIST: 'client/dist',
    },
  },
});
