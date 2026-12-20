import { delay, http, HttpResponse } from 'msw';
import { aMeResponse, aPingResponse } from '../fixtures';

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

/** The gateway as `pnpm dev:mock` sees it (frontend-testing): one handler per endpoint. */
export const handlers = [
  http.get('/api/ping', async () => {
    await delay(300);
    return HttpResponse.json(aPingResponse({ respondedAt: new Date().toISOString() }));
  }),
  http.get('/api/me', async () => {
    await delay(200);
    if (isSignedOut()) return problem(401, 'NOT_AUTHENTICATED');
    return HttpResponse.json(aMeResponse());
  }),
  http.post('/api/auth/logout', async () => {
    await delay(200);
    document.cookie = `${MOCK_SIGNED_OUT_COOKIE}=1; Path=/; SameSite=Lax`;
    return new HttpResponse(null, { status: 204 });
  }),
];
