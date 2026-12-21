import type { UserSummary } from '@meridian/api-schemas';
import { ALL_PERMISSIONS, isGrantable, isPermission } from '@meridian/permissions';
import { delay, http, HttpResponse } from 'msw';
import { aMeResponse, aPingResponse, aUserSummary } from '../fixtures';

/**
 * `pnpm dev:mock` starts signed in. Sign-out is remembered in this cookie, and the dev server's
 * `/api/auth/google` (vite.config.ts; MSW can't answer page navigations) clears it again.
 */
export const MOCK_SIGNED_OUT_COOKIE = 'meridian-mock-signed-out';

function isSignedOut(): boolean {
  return document.cookie.split('; ').some((c) => c.startsWith(`${MOCK_SIGNED_OUT_COOKIE}=`));
}

function problem(status: number, code: string) {
  return HttpResponse.json(
    { type: 'about:blank', title: code, status, code },
    { status, headers: { 'Content-Type': 'application/problem+json' } },
  );
}

/** `pnpm dev:mock` signs you in as the admin (every permission), so the Users screen shows. */
const me = aMeResponse({ permissions: [...ALL_PERMISSIONS] });

/** The users `dev:mock` lists; grants and revokes change them until the page reloads. */
const users: UserSummary[] = [
  aUserSummary({ ...me, lastSignedInAt: '2026-12-21T09:00:00.000Z' }),
  aUserSummary({ permissions: ['character.sheet.create', 'character.sheet.update'] }),
  aUserSummary({
    id: '7a3e9c10-2d4b-4f6a-9b8c-1e2f3a4b5c6d',
    displayName: 'Rookie',
    email: 'rookie@example.com',
  }),
];

/** The gateway as `pnpm dev:mock` sees it (frontend-testing): one handler per endpoint. */
export const handlers = [
  http.get('/api/ping', async () => {
    await delay(300);
    return HttpResponse.json(aPingResponse({ respondedAt: new Date().toISOString() }));
  }),
  http.get('/api/me', async () => {
    await delay(200);
    if (isSignedOut()) return problem(401, 'NOT_AUTHENTICATED');
    return HttpResponse.json(me);
  }),
  http.get('/api/users', async () => {
    await delay(300);
    return HttpResponse.json({ users });
  }),
  ...(['put', 'delete'] as const).map((method) =>
    http[method]('/api/users/:userId/permissions/:permission', async ({ params }) => {
      await delay(250);
      const permission = String(params.permission);
      const user = users.find((u) => u.id === params.userId);
      if (!isPermission(permission)) return problem(400, 'UNKNOWN_PERMISSION');
      if (!isGrantable(permission)) return problem(400, 'PERMISSION_NOT_GRANTABLE');
      if (!user) return problem(404, 'USER_NOT_FOUND');
      const held = new Set(user.permissions);
      if (method === 'put') held.add(permission);
      else held.delete(permission);
      user.permissions = ALL_PERMISSIONS.filter((p) => held.has(p));
      return new HttpResponse(null, { status: 204 });
    }),
  ),
  http.post('/api/auth/logout', async () => {
    await delay(200);
    document.cookie = `${MOCK_SIGNED_OUT_COOKIE}=1; Path=/; SameSite=Lax`;
    return new HttpResponse(null, { status: 204 });
  }),
];
