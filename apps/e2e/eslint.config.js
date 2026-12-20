import { base } from '@meridian/config/eslint';
import { defineConfig } from 'eslint/config';

export default defineConfig(base({ tsconfigRootDir: import.meta.dirname }), {
  // Not a service: the Playwright config reads where the stack is and whether it runs in CI.
  files: ['playwright.config.ts'],
  rules: { 'no-restricted-properties': 'off' },
});
