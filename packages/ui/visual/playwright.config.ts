import { defineConfig } from '@playwright/test';

// Visual regression for the UI kit (ADR-017): local only, run by visual/run.sh inside the
// official Playwright image pinned to our @playwright/test version, so fonts and anti-aliasing
// render the same on every machine. Baselines are committed in visual/__screenshots__/.
export default defineConfig({
  testDir: '.',
  testMatch: 'stories.visual.ts',
  snapshotPathTemplate: '{testDir}/__screenshots__/{arg}{ext}',
  outputDir: '../test-results/visual',
  reporter: [['list'], ['html', { outputFolder: '../playwright-report/visual', open: 'never' }]],
  fullyParallel: true,
  forbidOnly: true,
  use: {
    baseURL: 'http://127.0.0.1:6007',
    browserName: 'chromium',
    reducedMotion: 'reduce',
  },
  expect: {
    // No tolerance: the pinned image renders deterministically, so any changed pixel is a change.
    toHaveScreenshot: { animations: 'disabled', caret: 'hide' },
  },
  webServer: {
    command: 'node serve.mjs 6007',
    url: 'http://127.0.0.1:6007/index.json',
    reuseExistingServer: false,
  },
});
