import { defineConfig, devices } from '@playwright/test';

const PORT = Number(process.env.PORT ?? 4173);
const BASE_URL = process.env.BASE_URL ?? `http://localhost:${PORT}`;
const isCI = !!process.env.CI;

export default defineConfig({
  testDir: './tests',
  fullyParallel: true,
  forbidOnly: isCI,
  // Retries hide flakiness locally; in CI one retry plus the trace tells you *why* it flaked.
  retries: isCI ? 1 : 0,
  workers: isCI ? 2 : undefined,
  timeout: 30_000,
  expect: { timeout: 5_000 },
  reporter: [
    ['list'],
    ['html', { open: 'never' }],
    // Consumed by `npm run ai:triage` to summarise failures.
    ['json', { outputFile: 'test-results/results.json' }],
  ],
  use: {
    baseURL: BASE_URL,
    trace: 'retain-on-failure',
    screenshot: 'only-on-failure',
    video: 'retain-on-failure',
    testIdAttribute: 'data-testid',
  },
  projects: [
    {
      name: 'api',
      testDir: './tests/api',
    },
    {
      name: 'chromium',
      testIgnore: /api\//,
      use: { ...devices['Desktop Chrome'] },
    },
    {
      name: 'mobile',
      testIgnore: /api\/|a11y\//,
      grep: /@smoke/,
      use: { ...devices['Pixel 7'] },
    },
  ],
  // Starts the demo app before the run (and reuses it if it is already running locally).
  webServer: process.env.BASE_URL
    ? undefined
    : {
        command: 'node demo-app/server.mjs',
        url: `${BASE_URL}/api/health`,
        reuseExistingServer: !isCI,
        stdout: 'ignore',
        stderr: 'pipe',
      },
});
