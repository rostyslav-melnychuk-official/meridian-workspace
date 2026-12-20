import { PingResponseSchema, ProblemSchema } from '@meridian/api-schemas';
import { expect, test } from '@playwright/test';

test.describe('walking skeleton', () => {
  test('GET /api/ping answers through edge, gateway, identity and Postgres @smoke', async ({
    request,
  }) => {
    const res = await request.get('/api/ping');

    expect(res.status()).toBe(200);
    const body = PingResponseSchema.parse(await res.json());
    expect(body.message).toBe('pong');
    // The trace id: the same request is one trace in Grafana.
    expect(res.headers()['x-request-id']).toMatch(/^[0-9a-f]{32}$/);
  });

  test('an unknown API route is a 404 problem+json', async ({ request }) => {
    const res = await request.get('/api/does-not-exist');

    expect(res.status()).toBe(404);
    expect(res.headers()['content-type']).toMatch(/^application\/problem\+json/);
    expect(ProblemSchema.parse(await res.json())).toMatchObject({ code: 'NOT_FOUND' });
  });

  test('service probes are not reachable through edge', async ({ request }) => {
    // /readyz outside /api is a client-side route of the web app, not the gateway's probe.
    const readyz = await request.get('/readyz');
    expect(readyz.headers()['content-type']).toMatch(/^text\/html/);
    expect((await request.get('/api/healthz')).status()).toBe(404);
  });
});
