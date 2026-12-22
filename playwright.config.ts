import fs from 'fs';
import path from 'path';
import { defineConfig, devices } from '@playwright/test';

const envPath = path.resolve(__dirname, '.env.test');
if (fs.existsSync(envPath)) {
  process.loadEnvFile(envPath);
}

const baseURL = 'http://localhost:3000';

export default defineConfig({
  testDir: './e2e',
  // Every test reseeds the same database, so tests cannot run in parallel
  fullyParallel: false,
  workers: 1,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 2 : 0,
  reporter: process.env.CI ? [['github'], ['list']] : 'list',
  use: {
    baseURL,
    trace: 'on-first-retry',
    screenshot: 'only-on-failure',
  },
  projects: [
    {
      name: 'chromium',
      use: {
        ...devices['Desktop Chrome'],
        // Needed to read the copied block reference in blockReference.spec.ts
        permissions: ['clipboard-read', 'clipboard-write'],
      },
    },
  ],
  webServer: {
    command: 'npm start -- --port 3000',
    url: baseURL,
    reuseExistingServer: !process.env.CI,
    timeout: 120_000,
  },
});
