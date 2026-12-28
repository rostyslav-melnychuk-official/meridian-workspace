// @ts-check
import js from '@eslint/js';
import prettier from 'eslint-config-prettier';
import { defineConfig, globalIgnores } from 'eslint/config';
import globals from 'globals';
import reactHooks from 'eslint-plugin-react-hooks';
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
    globalIgnores([
      '**/dist/',
      '**/coverage/',
      '**/generated/',
      // Playwright's output: reports contain its own minified scripts.
      '**/playwright-report/',
      '**/test-results/',
    ]),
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

/**
 * React code that runs in the browser (packages/ui, apps/web): browser globals and the Rules of
 * Hooks. Add after `base(...)`.
 */
export function react() {
  return defineConfig({
    files: ['**/*.ts', '**/*.tsx'],
    extends: [reactHooks.configs.flat.recommended],
    languageOptions: { globals: globals.browser },
  });
}

/**
 * The UI kit knows nothing about the app (frontend-ui-kit, ADR-006): texts arrive as strings, and
 * forms, server state and routing belong to apps/web. Add after `react()`.
 */
export function uiKit() {
  return defineConfig({
    files: ['src/**/*.ts', 'src/**/*.tsx'],
    rules: {
      'no-restricted-imports': [
        'error',
        {
          patterns: [
            {
              group: [
                'react-intl',
                'react-hook-form',
                '@tanstack/*',
                'react-router',
                'react-router-*',
              ],
              message:
                'The UI kit takes texts and data as props; i18n, forms, queries and routing live in apps/web (frontend-ui-kit).',
            },
            {
              group: ['**/apps/**', '@meridian/web', '@meridian/web/*', '@meridian/api-schemas'],
              message: 'The UI kit imports nothing from the app or its API (frontend-ui-kit).',
            },
          ],
        },
      ],
    },
  });
}

/**
 * Layer rules for apps/web (frontend-architecture §2): feature UI draws from props, containers
 * only wire hooks to UI, and only hooks and api/ talk to the server. Add after `react()`.
 */
export function webApp() {
  const serverState = {
    group: ['@tanstack/*', '**/api/*', '**/shared/api', '**/shared/api/*'],
    message:
      'Server state lives in hooks; UI and containers get values and callbacks (frontend-architecture §2).',
  };
  return defineConfig(
    {
      files: ['src/features/*/ui/**/*.{ts,tsx}', 'src/shared/ui/**/*.{ts,tsx}'],
      ignores: ['**/*.test.{ts,tsx}'],
      rules: {
        'no-restricted-imports': [
          'error',
          {
            paths: [
              {
                name: 'react-router',
                importNames: ['useNavigate', 'useParams', 'useSearchParams', 'useLocation'],
                message: 'Navigation and route params belong to hooks (frontend-architecture §2).',
              },
            ],
            patterns: [
              serverState,
              {
                group: ['react-hook-form', '@hookform/*'],
                message:
                  'Feature UI places form components by name; only src/shared/form touches React Hook Form (frontend-forms).',
              },
              {
                group: ['**/hooks/*', '**/containers/*'],
                message: 'Feature UI takes props only (frontend-architecture §2).',
              },
              {
                group: ['@meridian/api-schemas'],
                allowTypeImports: true,
                message: 'Feature UI may use api-schemas types only (frontend-architecture §2).',
              },
            ],
          },
        ],
      },
    },
    {
      files: ['src/features/*/containers/**/*.{ts,tsx}'],
      rules: { 'no-restricted-imports': ['error', { patterns: [serverState] }] },
    },
    {
      files: ['src/features/*/api/**/*.ts', 'src/shared/api/**/*.ts'],
      ignores: ['**/*.test.ts'],
      rules: {
        'no-restricted-imports': [
          'error',
          {
            patterns: [
              {
                group: ['react', 'react-dom', '@tanstack/*', 'react-router'],
                message: 'api/ is one plain function per endpoint, no React (frontend-data §1).',
              },
            ],
          },
        ],
      },
    },
  );
}

/** Libraries only infrastructure (and presentation, for transport types) may import. */
const INFRASTRUCTURE_LIBRARIES = [
  '@prisma/*',
  '**/generated/prisma/**',
  '@grpc/*',
  '@nestjs/microservices',
  'nestjs-cls',
  '@nestjs-cls/*',
  '@confluentinc/*',
  '@meridian/contracts',
  '@meridian/contracts/*',
];

/**
 * Layer rules for a NestJS service (backend-architecture §2): domain/ is plain TypeScript, and
 * application/ reaches the outside world only through its ports. Add after `base(...)`.
 */
export function backendLayers() {
  return defineConfig(
    {
      files: ['src/modules/*/domain/**/*.ts'],
      rules: {
        'no-restricted-imports': [
          'error',
          {
            patterns: [
              {
                group: ['@nestjs/*', ...INFRASTRUCTURE_LIBRARIES],
                message:
                  'domain/ is plain TypeScript: no frameworks, SDKs or proto types (backend-architecture §2).',
              },
              {
                group: ['**/application/**', '**/infrastructure/**', '**/presentation/**'],
                message: 'domain/ imports only its own domain (backend-architecture §2).',
              },
            ],
          },
        ],
      },
    },
    {
      files: ['src/modules/*/application/**/*.ts'],
      rules: {
        'no-restricted-imports': [
          'error',
          {
            patterns: [
              {
                group: INFRASTRUCTURE_LIBRARIES,
                message:
                  'application/ reaches the outside world only through ports (backend-architecture §2).',
              },
              {
                group: ['**/infrastructure/**', '**/presentation/**'],
                message:
                  'application/ never imports infrastructure/ or presentation/ (backend-architecture §2).',
              },
            ],
          },
        ],
      },
    },
  );
}
