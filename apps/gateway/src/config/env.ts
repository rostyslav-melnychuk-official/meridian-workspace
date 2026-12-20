import { defineServiceEnv, grpcClientEnv } from '@meridian/service-kit/env';

/** gateway's environment (ADR-014). Loaded first by instrumentation.ts, so it imports only zod. */
export const gatewayEnv = defineServiceEnv('gateway', {
  ...grpcClientEnv('identity'),
});
