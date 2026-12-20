import tailwindcss from '@tailwindcss/vite';
import { defineMain } from '@storybook/react-vite/node';

// Storybook is the kit's workbench and documentation (ADR-006); every story is also a test
// (vitest.config.ts, ADR-017).
export default defineMain({
  framework: '@storybook/react-vite',
  stories: ['../src/**/*.mdx', '../src/**/*.stories.tsx'],
  addons: ['@storybook/addon-docs', '@storybook/addon-a11y', '@storybook/addon-vitest'],
  core: { disableTelemetry: true },
  viteFinal: (config) => ({ ...config, plugins: [...(config.plugins ?? []), tailwindcss()] }),
});
