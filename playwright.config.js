import { defineConfig, devices } from '@playwright/test';

const phone = {
  viewport: { width: 390, height: 844 },
  contextOptions: { reducedMotion: 'reduce' },
};

export default defineConfig({
  testDir: 'tests/browser',
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 1 : 0,
  use: { baseURL: 'http://localhost:8765', trace: 'retain-on-failure' },
  webServer: { command: 'npm start', url: 'http://localhost:8765', reuseExistingServer: true },
  projects: [
    {
      name: 'chromium',
      use: { ...phone, launchOptions: { executablePath: process.env.CHROMIUM || undefined } },
    },
    { name: 'webkit', use: { ...devices['iPhone 13'], ...phone } },
  ],
});
