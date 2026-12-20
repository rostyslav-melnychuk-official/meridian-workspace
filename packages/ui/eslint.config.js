import { base, react, uiKit } from '@meridian/config/eslint';
import storybook from 'eslint-plugin-storybook';
import { defineConfig } from 'eslint/config';

export default defineConfig(
  base({ tsconfigRootDir: import.meta.dirname }),
  react(),
  uiKit(),
  storybook.configs['flat/recommended'],
  { ignores: ['storybook-static/', 'visual/__screenshots__/', '!.storybook'] },
);
