import { defineConfig } from '@playwright/test'

export default defineConfig({
  testDir: 'e2e',
  timeout: 120_000,
  workers: 1,
  fullyParallel: false,
  reporter: 'line',
  use: {
    baseURL: 'http://127.0.0.1:43123',
    viewport: { width: 390, height: 844 },
    hasTouch: true,
    isMobile: true,
    deviceScaleFactor: 1,
    launchOptions: {
      executablePath: process.env.CHROME_PATH ?? '/opt/google/chrome/chrome',
      args: ['--no-sandbox', '--disable-dev-shm-usage', '--disable-background-timer-throttling', '--disable-renderer-backgrounding'],
    },
  },
  projects: [
    { name: 'phone', testIgnore: ['**/balloons.spec.ts', '**/proto-*.spec.ts'], use: { viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true } },
    { name: 'proto-phone', testMatch: '**/proto-*.spec.ts', use: { viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: false } },
    { name: 'proto-land', testMatch: '**/proto-*.spec.ts', use: { viewport: { width: 844, height: 390 }, hasTouch: true, isMobile: false } },
    { name: 'proto-1440', testMatch: '**/proto-*.spec.ts', use: { viewport: { width: 1440, height: 900 }, hasTouch: true, isMobile: false } },
    { name: 'proto-1920', testMatch: '**/proto-*.spec.ts', use: { viewport: { width: 1920, height: 1080 }, hasTouch: true, isMobile: false } },
    { name: 'suite-phone', testMatch: '**/balloons.spec.ts', use: { viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true } },
    { name: 'suite-land', testMatch: '**/balloons.spec.ts', use: { viewport: { width: 844, height: 390 }, hasTouch: true, isMobile: true } },
    { name: 'suite-1440', testMatch: '**/balloons.spec.ts', use: { viewport: { width: 1440, height: 900 }, hasTouch: true, isMobile: false } },
    { name: 'suite-1920', testMatch: '**/balloons.spec.ts', use: { viewport: { width: 1920, height: 1080 }, hasTouch: true, isMobile: false } },
  ],
  webServer: {
    command: 'npm run dev',
    url: 'http://127.0.0.1:43123',
    reuseExistingServer: true,
    timeout: 30_000,
  },
})
