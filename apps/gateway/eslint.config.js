import { backendLayers, base } from '@meridian/config/eslint';
import { defineConfig } from 'eslint/config';

export default defineConfig(base({ tsconfigRootDir: import.meta.dirname }), backendLayers());
