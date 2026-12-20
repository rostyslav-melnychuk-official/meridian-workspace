import { base, react, webApp } from '@meridian/config/eslint';
import { defineConfig } from 'eslint/config';

export default defineConfig(base({ tsconfigRootDir: import.meta.dirname }), react(), webApp());
