import { databaseEnv, defineServiceEnv, grpcServerEnv } from '@meridian/service-kit/env';

/** identity's environment (ADR-014). Loaded first by instrumentation.ts, so it imports only zod. */
export const identityEnv = defineServiceEnv('identity', {
  ...databaseEnv,
  ...grpcServerEnv,
});
