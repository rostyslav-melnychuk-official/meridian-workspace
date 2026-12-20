import type { EnvValues } from '@meridian/service-kit';
import type { identityEnv } from './env.js';

export type IdentityEnv = EnvValues<typeof identityEnv>;

export type OAuthConfig =
  | { provider: 'fake'; redirectUrl: string }
  | { provider: 'google'; redirectUrl: string; clientId: string; clientSecret: string };

/** identity's typed config, provided by AppModule. Inject it; never read the environment. */
export class IdentityConfig {
  readonly database: { url: string };
  readonly grpc: { port: number };
  readonly oauth: OAuthConfig;
  /** ADR-019: the admin's email; null when there is none. Personal data: never log it. */
  readonly adminEmail: string | null;

  constructor(env: IdentityEnv) {
    this.database = { url: env.DATABASE_URL };
    this.grpc = { port: env.GRPC_PORT };
    this.adminEmail = env.ADMIN_EMAIL ?? null;
    // identityEnv's check guarantees the Google credentials when the provider is google.
    this.oauth =
      env.OAUTH_PROVIDER === 'fake'
        ? { provider: 'fake', redirectUrl: env.OAUTH_REDIRECT_URL }
        : {
            provider: 'google',
            redirectUrl: env.OAUTH_REDIRECT_URL,
            clientId: env.GOOGLE_CLIENT_ID ?? '',
            clientSecret: env.GOOGLE_CLIENT_SECRET ?? '',
          };
  }
}
