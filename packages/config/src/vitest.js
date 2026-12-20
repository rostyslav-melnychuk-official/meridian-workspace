// @ts-check
import { defineConfig } from 'vitest/config';

// Nest DI reads constructor types from decorator metadata. Vite's own transform (oxc) emits it
// when asked, so tests need no SWC. Set here rather than left to tsconfig discovery.
const oxc = { decorator: { legacy: true, emitDecoratorMetadata: true } };

/** Unit tests: `*.spec.ts` next to the code. Fast, no Docker (ADR-017, `turbo test`). */
export function defineUnitConfig() {
  return defineConfig({
    oxc,
    test: {
      include: ['src/**/*.spec.ts'],
      environment: 'node',
    },
  });
}

/** Integration tests: `*.int-spec.ts` against real Postgres/Kafka in Testcontainers (`turbo test:int`). */
export function defineIntegrationConfig() {
  return defineConfig({
    oxc,
    test: {
      include: ['src/**/*.int-spec.ts'],
      environment: 'node',
      // Starting containers takes a while.
      testTimeout: 60_000,
      hookTimeout: 120_000,
    },
  });
}

/** Entry-point tests: `test/*.e2e-spec.ts` boot the Nest app in-process (`turbo test:e2e`). */
export function defineEntryPointConfig() {
  return defineConfig({
    oxc,
    test: {
      include: ['test/**/*.e2e-spec.ts'],
      environment: 'node',
    },
  });
}
