import type { MeResponse } from '@meridian/api-schemas';

/** Who is calling (backend-architecture §5). Permissions arrive with ADR-019's access control. */
export interface Actor {
  userId: string;
}

/** What SessionGuard attaches to an authenticated request. */
export interface RequestSession {
  actor: Actor;
  user: MeResponse;
}

export const REQUEST_SESSION = Symbol('meridian.session');

export interface RequestWithSession {
  [REQUEST_SESSION]?: RequestSession;
}
