import { z } from 'zod';
import { databaseEnv, defineServiceEnv, envVar, grpcServerEnv } from '@meridian/service-kit/env';

/** identity's environment (ADR-014). Loaded first by instrumentation.ts, so it imports only zod. */
export const identityEnv = defineServiceEnv(
  'identity',
  {
    ...databaseEnv,
    ...grpcServerEnv,
    OAUTH_PROVIDER: envVar(z.enum(['google', 'fake']).default('google'), {
      description:
        'Sign-in provider: google, or fake (test users without Google, for development and e2e; refused in production).',
      example: 'fake',
    }),
    OAUTH_REDIRECT_URL: envVar(z.url(), {
      description:
        "The gateway's sign-in callback, exactly as registered in the Google Cloud Console.",
      example: 'http://localhost:8080/api/auth/google/callback',
    }),
    GOOGLE_CLIENT_ID: envVar(z.string().min(1).optional(), {
      description:
        'Google OAuth client id (Google Cloud Console). Required when OAUTH_PROVIDER=google.',
      example: '1234567890-abc.apps.googleusercontent.com',
    }),
    GOOGLE_CLIENT_SECRET: envVar(z.string().min(1).optional(), {
      description: 'Google OAuth client secret. Required when OAUTH_PROVIDER=google.',
      secret: true,
    }),
    ADMIN_EMAIL: envVar(z.email().optional(), {
      description:
        "The admin's Google email (ADR-019). That user is given every permission when they sign in (the first sign-in creates the account) and when identity starts. Empty: no admin.",
      example: 'admin@test.meridian.local',
    }),
  },
  {
    check: (env) => [
      ...(env.OAUTH_PROVIDER === 'fake' && env.NODE_ENV === 'production'
        ? [{ variable: 'OAUTH_PROVIDER', message: 'fake is not allowed when NODE_ENV=production' }]
        : []),
      ...(env.OAUTH_PROVIDER === 'google' && !env.GOOGLE_CLIENT_ID
        ? [{ variable: 'GOOGLE_CLIENT_ID', message: 'required when OAUTH_PROVIDER=google' }]
        : []),
      ...(env.OAUTH_PROVIDER === 'google' && !env.GOOGLE_CLIENT_SECRET
        ? [{ variable: 'GOOGLE_CLIENT_SECRET', message: 'required when OAUTH_PROVIDER=google' }]
        : []),
    ],
  },
);
