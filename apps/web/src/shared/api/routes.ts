/** Every gateway path the app calls, built in one place (frontend-data §1). */
export const apiRoutes = {
  ping: () => '/api/ping',
  /** The signed-in user; 401 `NOT_AUTHENTICATED` when signed out. */
  me: () => '/api/me',
  logout: () => '/api/auth/logout',
  /** Every user with their permissions (`identity.permission.manage`). */
  users: () => '/api/users',
  /** One grant: `PUT` grants, `DELETE` revokes. */
  userPermission: (userId: string, permission: string) =>
    `/api/users/${encodeURIComponent(userId)}/permissions/${encodeURIComponent(permission)}`,
  /**
   * Starts Google sign-in. A full-page navigation, not a fetch: the gateway redirects to Google and
   * back, then to `returnTo` (an in-app path) or to `/sign-in?error=<code>`.
   */
  signIn: (returnTo: string) => `/api/auth/google?returnTo=${encodeURIComponent(returnTo)}`,
  /** Server-sent events (ADR-005): `/api/live/<stream>`. */
  live: (stream: string) => `/api/live/${encodeURIComponent(stream)}`,
} as const;
