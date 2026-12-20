import { storybookTest } from '@storybook/addon-vitest/vitest-plugin';
import { playwright } from '@vitest/browser-playwright';
import { defineConfig } from 'vitest/config';

// Every story is a test: it renders, its `play` function passes, and axe finds no violations.
// Runs in real Chromium (`pnpm exec playwright install chromium` once). ADR-017, frontend-testing.
export default defineConfig({
  // Pre-bundle up front: a dependency discovered mid-run makes Vite reload and fail the tests (cold
  // caches, as in CI).
  optimizeDeps: {
    include: [
      'class-variance-authority',
      'clsx',
      'lucide-react',
      'radix-ui',
      'react',
      'react-dom',
      'react/jsx-dev-runtime',
      'sonner',
      'tailwind-merge',
    ],
  },
  test: {
    projects: [
      {
        plugins: [storybookTest({ configDir: `${import.meta.dirname}/.storybook` })],
        test: {
          name: 'storybook',
          browser: {
            enabled: true,
            headless: true,
            provider: playwright(),
            instances: [{ browser: 'chromium' }],
          },
        },
      },
    ],
  },
});
