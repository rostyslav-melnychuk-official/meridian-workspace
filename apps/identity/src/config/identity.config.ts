import type { EnvValues } from '@meridian/service-kit';
import type { identityEnv } from './env.js';

export type IdentityEnv = EnvValues<typeof identityEnv>;

/** identity's typed config, provided by AppModule. Inject it; never read the environment. */
export class IdentityConfig {
  readonly database: { url: string };
  readonly grpc: { port: number };

  constructor(env: IdentityEnv) {
    this.database = { url: env.DATABASE_URL };
    this.grpc = { port: env.GRPC_PORT };
  }
}
