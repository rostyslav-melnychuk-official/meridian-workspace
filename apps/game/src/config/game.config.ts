import type { EnvValues } from '@meridian/service-kit';
import type { gameEnv } from './env.js';

export type GameEnv = EnvValues<typeof gameEnv>;

/** game's typed config, provided by AppModule. Inject it; never read the environment. */
export class GameConfig {
  readonly database: { url: string };
  readonly grpc: { port: number };

  constructor(env: GameEnv) {
    this.database = { url: env.DATABASE_URL };
    this.grpc = { port: env.GRPC_PORT };
  }
}
