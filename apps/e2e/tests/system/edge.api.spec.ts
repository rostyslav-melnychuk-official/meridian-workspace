import { expect, test } from '@playwright/test';

test.describe('edge', () => {
  test('serves the app with security headers and revalidates index.html', async ({ request }) => {
    const res = await request.get('/');

    expect(res.status()).toBe(200);
    const headers = res.headers();
    expect(headers['content-type']).toMatch(/^text\/html/);
    expect(headers['cache-control']).toBe('no-cache');
    expect(headers['content-security-policy']).toContain("default-src 'self'");
    expect(headers['content-security-policy']).toContain("frame-ancestors 'none'");
    expect(headers['x-content-type-options']).toBe('nosniff');
    expect(headers['x-frame-options']).toBe('DENY');
    expect(headers['referrer-policy']).toBe('strict-origin-when-cross-origin');
    expect(headers.server).toBeUndefined();
  });

  test('serves hashed bundles as immutable, and a missing one as 404', async ({ request }) => {
    const html = await (await request.get('/')).text();
    const script = /src="(\/assets\/[^"]+\.js)"/.exec(html)?.[1];
    expect(script).toBeDefined();

    const res = await request.get(script ?? '');
    expect(res.status()).toBe(200);
    expect(res.headers()['cache-control']).toBe('public, max-age=31536000, immutable');

    expect((await request.get('/assets/missing-0000.js')).status()).toBe(404);
  });

  test('sends security headers on API responses too', async ({ request }) => {
    const res = await request.get('/api/ping');

    expect(res.headers()['x-content-type-options']).toBe('nosniff');
    // The app's CSP is for documents; the API (and its docs UI) don't get it.
    expect(res.headers()['content-security-policy']).toBeUndefined();
  });
});
