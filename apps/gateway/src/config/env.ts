import { z } from 'zod';
import { defineServiceEnv, envVar, grpcClientEnv } from '@meridian/service-kit/env';

/** gateway's environment (ADR-014). Loaded first by instrumentation.ts, so it imports only zod. */
export const gatewayEnv = defineServiceEnv('gateway', {
  ...grpcClientEnv('identity'),
  ...grpcClientEnv('game'),
  PUBLIC_ORIGIN: envVar(z.url(), {
    description:
      "The app's public origin. State-changing requests must come from it (CSRF, ADR-008).",
    example: 'http://localhost:8080',
  }),
  SESSION_COOKIE_SECURE: envVar(z.stringbool().default(true), {
    description:
      'Mark the session cookie Secure (HTTPS only). false only for local http stacks: WebKit drops Secure cookies on http://localhost.',
    example: 'true',
  }),
});
