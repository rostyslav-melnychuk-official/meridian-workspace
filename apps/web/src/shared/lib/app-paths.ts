/** In-app paths (the SPA's own routes), built in one place like `apiRoutes`. */
export const appPaths = {
  home: '/',
  account: '/account',
  /** The signed-in user's campaigns. */
  campaigns: '/campaigns',
  campaign: (campaignId: string) => `/campaigns/${encodeURIComponent(campaignId)}`,
  /** One character sheet in its campaign. */
  sheet: (campaignId: string, sheetId: string) =>
    `/campaigns/${encodeURIComponent(campaignId)}/sheets/${encodeURIComponent(sheetId)}`,
  /** An invite link: the GM shares `<origin>/join/<code>`. */
  join: (code: string) => `/join/${encodeURIComponent(code)}`,
  /** Users and their permissions; needs `identity.permission.manage`. */
  adminUsers: '/admin/users',
  /** The sign-in screen, remembering where to go afterwards. */
  signIn: (returnTo?: string) =>
    returnTo === undefined ? '/sign-in' : `/sign-in?returnTo=${encodeURIComponent(returnTo)}`,
} as const;

const SIGN_IN_PATH = '/sign-in';

/**
 * A return target that is safe to navigate to: a path inside the app, never another site
 * (`https://…`, `//host`, `/\host`) and never the sign-in screen itself. Anything else is `/`.
 * The gateway checks it again; this keeps the app from bouncing off a bad link.
 */
export function safeReturnTo(value: string | null | undefined): string {
  if (!value?.startsWith('/')) return appPaths.home;
  if (value.startsWith('//') || value.startsWith('/\\')) return appPaths.home;
  // eslint-disable-next-line no-control-regex
  if (/[\u0000-\u001f\u007f]/.test(value)) return appPaths.home;
  const path = value.split(/[?#]/, 1)[0];
  if (path === SIGN_IN_PATH) return appPaths.home;
  return value;
}
