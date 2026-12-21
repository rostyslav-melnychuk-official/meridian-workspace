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
  /** The caller's campaigns; `POST` creates one. */
  campaigns: () => '/api/campaigns',
  /** One campaign; `PATCH` renames it. */
  campaign: (campaignId: string) => `/api/campaigns/${encodeURIComponent(campaignId)}`,
  /** `POST`: a new invite code (GM only). */
  campaignInviteCode: (campaignId: string) =>
    `/api/campaigns/${encodeURIComponent(campaignId)}/invite-code`,
  /** `DELETE`: remove a player, or leave with your own id. */
  campaignMember: (campaignId: string, userId: string) =>
    `/api/campaigns/${encodeURIComponent(campaignId)}/members/${encodeURIComponent(userId)}`,
  /** A campaign's sheets the caller sees; `POST` creates one. */
  campaignSheets: (campaignId: string) => `/api/campaigns/${encodeURIComponent(campaignId)}/sheets`,
  /** One sheet; `PUT` saves its content, `DELETE` deletes it (GM). */
  sheet: (sheetId: string) => `/api/sheets/${encodeURIComponent(sheetId)}`,
  /** `PUT { level }`: the quick power-reserve change. */
  sheetPowerReserve: (sheetId: string) =>
    `/api/sheets/${encodeURIComponent(sheetId)}/power-reserve`,
  /** `PUT { userId }`: assign or unassign (GM). */
  sheetAssignee: (sheetId: string) => `/api/sheets/${encodeURIComponent(sheetId)}/assignee`,
  /** `PUT { status }`: archive or restore (GM). */
  sheetStatus: (sheetId: string) => `/api/sheets/${encodeURIComponent(sheetId)}/status`,
  /** `POST { code }`. Invite codes go in the body, never in an API URL (campaigns design §8). */
  invitePreview: () => '/api/invites/preview',
  /** `POST { code }`. */
  inviteJoin: () => '/api/invites/join',
  /**
   * Starts Google sign-in. A full-page navigation, not a fetch: the gateway redirects to Google and
   * back, then to `returnTo` (an in-app path) or to `/sign-in?error=<code>`.
   */
  signIn: (returnTo: string) => `/api/auth/google?returnTo=${encodeURIComponent(returnTo)}`,
  /** Server-sent events (ADR-005): `/api/live/<stream>`. */
  live: (stream: string) => `/api/live/${encodeURIComponent(stream)}`,
} as const;
