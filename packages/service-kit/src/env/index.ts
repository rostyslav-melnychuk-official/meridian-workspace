// Env catalogue and loader. Imports only zod, so a service's `instrumentation.ts` can load its env
// before anything else is imported (see ../telemetry).
export * from './catalogue.js';
export * from './define-service-env.js';
export {
  envVar,
  type EnvSchema,
  type EnvShape,
  type EnvVarInfo,
  type EnvVarMeta,
} from './env-var.js';
