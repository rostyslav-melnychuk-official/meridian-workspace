/** Every gateway path the app calls, built in one place (frontend-data §1). */
export const apiRoutes = {
  ping: () => '/api/ping',
  /** Server-sent events (ADR-005): `/api/live/<stream>`. */
  live: (stream: string) => `/api/live/${encodeURIComponent(stream)}`,
} as const;
