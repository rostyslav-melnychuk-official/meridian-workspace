import type { MeResponse } from '@meridian/api-schemas';
import type { Actor } from '@meridian/service-kit';

export type { Actor } from '@meridian/service-kit';

/** What SessionGuard attaches to an authenticated request. */
export interface RequestSession {
  /** Who is calling, with their permissions (ADR-019); forwarded to services as metadata. */
  actor: Actor;
  user: MeResponse;
}

export const REQUEST_SESSION = Symbol('meridian.session');

export interface RequestWithSession {
  [REQUEST_SESSION]?: RequestSession;
}
