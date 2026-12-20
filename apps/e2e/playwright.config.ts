import { defineConfig, devices } from '@playwright/test';

/**
 * System tests against the compose stack, through edge only (ADR-017, e2e-testing). Start it with
 * `pnpm stack --profile e2e up -d --build --wait`. E2E_BASE_URL points elsewhere if needed.
 */
const baseURL = process.env.E2E_BASE_URL ?? 'http://localhost:8080';
const ci = !!process.env.CI;
const API_TESTS = '**/*.api.spec.ts';

export default defineConfig({
  testDir: './tests',
  globalSetup: './global-setup.ts',
  fullyParallel: true,
  forbidOnly: ci,
  // Retries only in CI: a test that needs them locally is flaky and gets fixed.
  retries: ci ? 2 : 0,
  reporter: ci
    ? [['github'], ['html', { open: 'never' }], ['list']]
    : [['list'], ['html', { open: 'never' }]],
  use: {
    baseURL,
    trace: 'retain-on-failure',
    locale: 'en-US',
  },
  projects: [
    // Players at the table: WebKit, close to Safari on an iPhone.
    { name: 'phone', testIgnore: API_TESTS, use: { ...devices['iPhone 15'] } },
    // GM screens.
    {
      name: 'desktop',
      testIgnore: API_TESTS,
      use: { ...devices['Desktop Chrome'], viewport: { width: 1280, height: 800 } },
    },
    // REST rules and SSE, no browser.
    { name: 'api', testMatch: API_TESTS },
  ],
});
