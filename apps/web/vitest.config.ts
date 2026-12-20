import react from '@vitejs/plugin-react';
import { defineConfig } from 'vitest/config';

/**
 * Unit tests for form components, feature UI and hooks (frontend-testing): `*.test.ts(x)` next
 * to the code, in jsdom. User flows are tested in apps/e2e; the UI kit in its own story tests.
 */
export default defineConfig({
  plugins: [react()],
  test: {
    include: ['src/**/*.test.{ts,tsx}'],
    environment: 'jsdom',
    setupFiles: ['./src/test/setup.ts'],
    // Snapshots of feature UI sit next to the component.
    resolveSnapshotPath: (testPath, ext) => `${testPath}${ext}`,
    restoreMocks: true,
    unstubGlobals: true,
  },
});
