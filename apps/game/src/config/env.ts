import { databaseEnv, defineServiceEnv, grpcServerEnv } from '@meridian/service-kit/env';

/** game's environment (ADR-014). Loaded first by instrumentation.ts, so it imports only the kit's env. */
export const gameEnv = defineServiceEnv('game', {
  ...databaseEnv,
  ...grpcServerEnv,
});
