import { Metadata, status } from '@grpc/grpc-js';
import { PingResponseSchema, ProblemSchema, type PingResponse } from '@meridian/api-schemas';
import { loadEnv } from '@meridian/service-kit';
import { createTestServiceApp } from '@meridian/service-kit/testing';
import type { INestApplication } from '@nestjs/common';
import request from 'supertest';
import type { App } from 'supertest/types.js';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { AppModule } from '../src/app.module.js';
import { gatewayEnv } from '../src/config/env.js';
import { configureHttp } from '../src/configure-http.js';
import { IdentityClient } from '../src/infrastructure/identity/identity.client.js';

// The REST entry point wired as in production, with identity faked (backend-testing).

class FakeIdentityClient extends IdentityClient {
  next: () => Promise<PingResponse> = () =>
    Promise.resolve({ message: 'pong', respondedAt: '2026-12-20T10:00:00.000Z' });

  ping(): Promise<PingResponse> {
    return this.next();
  }
}

describe('gateway REST', () => {
  const identity = new FakeIdentityClient();
  let app: INestApplication;
  const server = () => app.getHttpServer() as App;

  beforeAll(async () => {
    const env = loadEnv(gatewayEnv, {
      NODE_ENV: 'test',
      IDENTITY_GRPC_URL: '127.0.0.1:1',
      OTEL_EXPORTER_OTLP_ENDPOINT: 'http://127.0.0.1:4318',
      LOG_LEVEL: 'fatal',
    });
    app = await createTestServiceApp(gatewayEnv, env, {
      appModule: (e) => AppModule.forRoot(e),
      configure: configureHttp,
      override: (m) => m.overrideProvider(IdentityClient).useValue(identity),
    });
    await app.init();
  });

  beforeEach(() => {
    identity.next = () =>
      Promise.resolve({ message: 'pong', respondedAt: '2026-12-20T10:00:00.000Z' });
  });

  afterAll(async () => {
    await app.close();
  });

  it('GET /api/ping returns what identity answered', async () => {
    const res = await request(server()).get('/api/ping').expect(200);

    expect(res.headers).not.toHaveProperty('x-powered-by');
    expect(PingResponseSchema.parse(res.body)).toEqual({
      message: 'pong',
      respondedAt: '2026-12-20T10:00:00.000Z',
    });
  });

  it('GET /api/ping is 503 problem+json when identity is unavailable', async () => {
    identity.next = () =>
      Promise.reject(
        Object.assign(new Error('14 UNAVAILABLE: No connection established'), {
          code: status.UNAVAILABLE,
          details: 'No connection established',
          metadata: new Metadata(),
        }),
      );

    const res = await request(server()).get('/api/ping').expect(503);

    expect(res.headers['content-type']).toMatch(/^application\/problem\+json/);
    expect(ProblemSchema.parse(res.body)).toMatchObject({ code: 'SERVICE_UNAVAILABLE' });
  });

  it('GET /api/ping is 500 when identity answers outside the contract', async () => {
    identity.next = () => Promise.resolve({ message: 'pong', respondedAt: 'yesterday' });

    const res = await request(server()).get('/api/ping').expect(500);

    expect(res.body).toMatchObject({ code: 'INTERNAL' });
  });

  it('unknown routes are 404 problem+json', async () => {
    const res = await request(server()).get('/api/nope').expect(404);

    expect(ProblemSchema.parse(res.body)).toMatchObject({ code: 'NOT_FOUND' });
  });

  it('serves the OpenAPI document with /api/ping and its schemas', async () => {
    const res = await request(server()).get('/api/docs-json').expect(200);
    const doc = res.body as { paths: Record<string, unknown>; components: { schemas: object } };

    expect(doc.paths).toHaveProperty('/api/ping');
    // @ZodResponse names its schema `<id>_Output`; a plain @ApiResponse DTO keeps `<id>`.
    expect(Object.keys(doc.components.schemas)).toEqual(
      expect.arrayContaining(['PingResponse_Output', 'Problem']),
    );
  });

  it('serves the probes outside /api', async () => {
    await request(server()).get('/healthz').expect(200);
    await request(server()).get('/readyz').expect(200);
    await request(server()).get('/api/healthz').expect(404);
  });
});
