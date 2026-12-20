// @ts-check
import js from '@eslint/js';
import prettier from 'eslint-config-prettier';
import { defineConfig, globalIgnores } from 'eslint/config';
import globals from 'globals';
import tseslint from 'typescript-eslint';

/**
 * Base ESLint config for every TypeScript package and app: type-aware typescript-eslint rules,
 * with formatting left to Prettier. Layer boundary rules (eslint-plugin-boundaries) are added
 * by the backend/frontend presets when the first folder they protect exists.
 *
 * @param {{ tsconfigRootDir: string }} options pass `import.meta.dirname` from the package
 */
export function base({ tsconfigRootDir }) {
  return defineConfig(
    globalIgnores(['**/dist/', '**/coverage/', '**/generated/']),
    js.configs.recommended,
    tseslint.configs.strictTypeChecked,
    {
      languageOptions: {
        globals: globals.node,
        parserOptions: { projectService: true, tsconfigRootDir },
      },
      rules: {
        // Nest modules are empty classes that carry a decorator.
        '@typescript-eslint/no-extraneous-class': ['error', { allowWithDecorator: true }],
        // Nest declares option types as classes (NestApplicationOptions...) and expects literals.
        '@typescript-eslint/no-unsafe-class-instance-assignment': 'off',
        '@typescript-eslint/restrict-template-expressions': ['error', { allowNumber: true }],
        '@typescript-eslint/no-unused-vars': [
          'error',
          { argsIgnorePattern: '^_', varsIgnorePattern: '^_' },
        ],
        // Only a service's config (built with @meridian/service-kit) reads the environment.
        'no-restricted-properties': [
          'error',
          {
            object: 'process',
            property: 'env',
            message: 'Read typed config from DI instead (ADR-014, backend-infra-adapter).',
          },
        ],
      },
    },
    {
      files: ['**/*.js', '**/*.mjs'],
      extends: [tseslint.configs.disableTypeChecked],
    },
    prettier,
  );
}
