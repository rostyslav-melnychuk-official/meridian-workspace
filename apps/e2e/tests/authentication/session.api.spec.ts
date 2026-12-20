import { MeResponseSchema, ProblemSchema } from '@meridian/api-schemas';
import { expect, test } from '@playwright/test';
import { emailOf, fromTheApp, signIn, signInPath, uniqueUser } from '../../fixtures/auth.js';

test.describe('authentication', () => {
  test('authentication › Test user signs in through the fake provider', async ({ request }) => {
    const user = uniqueUser();
    await signIn(request, user);

    const res = await request.get('/api/me');

    expect(res.status()).toBe(200);
    expect(MeResponseSchema.parse(await res.json())).toMatchObject({ email: emailOf(user) });
  });

  test('authentication › Session cookie is set on sign-in', async ({ request }) => {
    // Stop at each redirect to see the callback's answer.
    const start = await request.get(signInPath(uniqueUser()), { maxRedirects: 0 });
    expect(start.status()).toBe(302);
    const callback = await request.get(start.headers()['location'] ?? '', { maxRedirects: 0 });

    expect(callback.status()).toBe(302);
    expect(callback.headers()['location']).toBe('/');
    const cookie = callback
      .headersArray()
      .find(
        (h) => h.name.toLowerCase() === 'set-cookie' && h.value.startsWith('meridian_session='),
      );
    // The e2e stack is plain http, so the cookie isn't Secure there (SESSION_COOKIE_SECURE).
    expect(cookie?.value).toMatch(/HttpOnly/i);
    expect(cookie?.value).toMatch(/SameSite=Lax/i);
    expect(cookie?.value).toMatch(/Path=\//);
  });

  test('authentication › Requests without a valid session are rejected', async ({ request }) => {
    const res = await request.get('/api/me');

    expect(res.status()).toBe(401);
    expect(ProblemSchema.parse(await res.json())).toMatchObject({ code: 'NOT_AUTHENTICATED' });
  });

  test('authentication › Callback from another browser is refused', async ({
    playwright,
    baseURL,
  }) => {
    const started = await playwright.request.newContext({ baseURL });
    const other = await playwright.request.newContext({ baseURL });
    const start = await started.get(signInPath(uniqueUser()), { maxRedirects: 0 });

    // The callback URL is opened in a browser that didn't start this sign-in.
    const callback = await other.get(start.headers()['location'] ?? '', { maxRedirects: 0 });

    expect(callback.headers()['location']).toBe('/sign-in?error=SIGN_IN_FAILED');
    expect((await other.get('/api/me')).status()).toBe(401);
    await Promise.all([started.dispose(), other.dispose()]);
  });

  test('authentication › Ended session cannot be reused', async ({ request, baseURL }) => {
    await signIn(request, uniqueUser());
    const { cookies } = await request.storageState();
    const session = cookies.find((c) => c.name === 'meridian_session');
    expect(session).toBeDefined();

    const out = await request.post('/api/auth/logout', { headers: fromTheApp(baseURL) });
    expect(out.status()).toBe(204);

    // The old cookie, sent again by hand after sign-out.
    const res = await request.get('/api/me', {
      headers: { cookie: `meridian_session=${session?.value ?? ''}` },
    });
    expect(res.status()).toBe(401);
  });

  test('authentication › Request from another origin is refused', async ({ request, baseURL }) => {
    await signIn(request, uniqueUser());

    const res = await request.post('/api/auth/logout', {
      headers: { origin: 'https://evil.example' },
    });

    expect(res.status()).toBe(403);
    expect(ProblemSchema.parse(await res.json())).toMatchObject({ code: 'ORIGIN_NOT_ALLOWED' });
    // The session still works.
    expect((await request.get('/api/me')).status()).toBe(200);
    // A state-changing request without any Origin is refused too.
    const bare = await request.post('/api/auth/logout');
    expect(bare.status()).toBe(403);
    expect(
      (await request.post('/api/auth/logout', { headers: fromTheApp(baseURL) })).status(),
    ).toBe(204);
  });
});
