import type { EnvValues } from '@meridian/service-kit';
import type { gatewayEnv } from './env.js';

export type GatewayEnv = EnvValues<typeof gatewayEnv>;

/** gateway's typed config, provided by AppModule. Inject it; never read the environment. */
export class GatewayConfig {
  readonly identity: { grpcUrl: string };
  readonly game: { grpcUrl: string };
  readonly grpc: { deadlineMs: number };
  /** OpenAPI document and UI at /api/docs, outside production only (backend-gateway-endpoint). */
  readonly openApi: { enabled: boolean };
  /** Origin the browser app is served from, e.g. `https://meridian.example`. */
  readonly publicOrigin: string;
  readonly session: { cookieSecure: boolean };

  constructor(env: GatewayEnv) {
    this.identity = { grpcUrl: env.IDENTITY_GRPC_URL };
    this.game = { grpcUrl: env.GAME_GRPC_URL };
    this.grpc = { deadlineMs: env.GRPC_DEADLINE_MS };
    this.openApi = { enabled: env.NODE_ENV !== 'production' };
    this.publicOrigin = new URL(env.PUBLIC_ORIGIN).origin;
    this.session = { cookieSecure: env.SESSION_COOKIE_SECURE };
  }
}
