import { Metadata, status } from '@grpc/grpc-js';
import {
  MeResponseSchema,
  PingResponseSchema,
  ProblemSchema,
  UserListResponseSchema,
  type MeResponse,
  type PingResponse,
  type UserSummary,
} from '@meridian/api-schemas';
import { ERROR_CODE_METADATA_KEY } from '@meridian/service-kit/grpc';
import { loadEnv, type Actor } from '@meridian/service-kit';
import { createTestServiceApp } from '@meridian/service-kit/testing';
import { Controller, Get, Module, type INestApplication } from '@nestjs/common';
import request from 'supertest';
import type { App } from 'supertest/types.js';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { AppModule } from '../src/app.module.js';
import { gatewayEnv } from '../src/config/env.js';
import { configureHttp } from '../src/configure-http.js';
import { RequirePermission } from '../src/presentation/http/auth/require-permission.js';
import {
  IdentityClient,
  type CompletedSignIn,
  type StartedSignIn,
  type ValidatedSession,
} from '../src/infrastructure/identity/identity.client.js';

// The REST entry point wired as in production, with identity faked (backend-testing).

const ORIGIN = 'http://localhost:8080';
const user: MeResponse = {
  id: '0193f4a0-0000-7000-8000-000000000001',
  displayName: 'Чемпіон',
  email: 'champion@example.com',
  permissions: [],
};

/** A user whose session carries `permissions`. */
function userWith(n: number, permissions: string[]): MeResponse {
  return {
    id: `0193f4a0-0000-7000-8000-${n.toString().padStart(12, '0')}`,
    displayName: `User ${n.toString()}`,
    email: `user${n.toString()}@example.com`,
    permissions,
  };
}

/** Test-only route behind the early permission check (access-control, design §8). */
@Controller('probe')
class PermissionProbeController {
  @Get('sheets')
  @RequirePermission('character.sheet.create')
  sheets() {
    return { ok: true };
  }
}

@Module({ controllers: [PermissionProbeController] })
class PermissionProbeModule {}

function grpcError(code: status, errorCode?: string) {
  const metadata = new Metadata();
  if (errorCode) metadata.set(ERROR_CODE_METADATA_KEY, errorCode);
  return Object.assign(new Error(`${code} ${errorCode ?? ''}`), {
    code,
    details: errorCode ?? 'failed',
    metadata,
  });
}

/** identity as the gateway sees it: sign-ins for state `state-N`, sessions by token. */
class FakeIdentityClient extends IdentityClient {
  next: () => Promise<PingResponse> = () =>
    Promise.resolve({ message: 'pong', respondedAt: '2026-12-20T10:00:00.000Z' });
  sessions = new Map<string, ValidatedSession>();
  completeError: Error | null = null;
  validations = 0;
  /** The user a sign-in with this code gets; `user` otherwise. */
  readonly usersByCode = new Map<string, MeResponse>();
  /** Calls made with an actor, as identity would receive them. */
  readonly actorCalls: { call: string; actor: Actor; args: string[] }[] = [];
  listed: UserSummary[] = [];
  manageError: Error | null = null;
  private started = 0;

  ping(): Promise<PingResponse> {
    return this.next();
  }

  startSignIn(input: { returnTo: string; loginHint?: string }): Promise<StartedSignIn> {
    this.started += 1;
    const state = `state-${this.started}`;
    const hint = input.loginHint ? `&as=${input.loginHint}` : '';
    return Promise.resolve({
      state,
      authorizationUrl: `https://accounts.google.test/auth?state=${state}&return=${encodeURIComponent(input.returnTo)}${hint}`,
    });
  }

  readonly completions: { state: string; code: string; iss?: string | undefined }[] = [];

  completeSignIn(input: {
    state: string;
    code: string;
    iss?: string | undefined;
  }): Promise<CompletedSignIn> {
    this.completions.push(input);
    if (this.completeError) return Promise.reject(this.completeError);
    const sessionToken = `token-for-${input.code}`;
    const expiresAt = new Date(Date.now() + 30 * 24 * 60 * 60 * 1000);
    const signedIn = this.usersByCode.get(input.code) ?? user;
    this.sessions.set(sessionToken, { user: signedIn, expiresAt });
    return Promise.resolve({ sessionToken, expiresAt, returnTo: '/account', user: signedIn });
  }

  validateSession(sessionToken: string): Promise<ValidatedSession> {
    this.validations += 1;
    const session = this.sessions.get(sessionToken);
    return session
      ? Promise.resolve(session)
      : Promise.reject(grpcError(status.UNAUTHENTICATED, 'NOT_AUTHENTICATED'));
  }

  signOut(sessionToken: string): Promise<void> {
    this.sessions.delete(sessionToken);
    return Promise.resolve();
  }

  listUsers(actor: Actor): Promise<UserSummary[]> {
    this.actorCalls.push({ call: 'listUsers', actor, args: [] });
    return this.manageError ? Promise.reject(this.manageError) : Promise.resolve(this.listed);
  }

  grantPermission(actor: Actor, userId: string, permission: string): Promise<void> {
    return this.change('grant', actor, userId, permission);
  }

  revokePermission(actor: Actor, userId: string, permission: string): Promise<void> {
    return this.change('revoke', actor, userId, permission);
  }

  /** Applies a grant or revoke to the user's stored session, as identity's data would change. */
  private change(call: string, actor: Actor, userId: string, permission: string): Promise<void> {
    this.actorCalls.push({ call, actor, args: [userId, permission] });
    if (this.manageError) return Promise.reject(this.manageError);
    for (const session of this.sessions.values()) {
      if (session.user.id !== userId) continue;
      const held = new Set(session.user.permissions);
      if (call === 'grant') held.add(permission);
      else held.delete(permission);
      session.user = { ...session.user, permissions: [...held] };
    }
    return Promise.resolve();
  }
}

/** `name=value` of a Set-Cookie header, plus its attributes. */
function cookieFrom(res: request.Response, name: string): string | undefined {
  const header = res.headers['set-cookie'] as unknown as string[] | undefined;
  return header?.find((c) => c.startsWith(`${name}=`));
}

describe('gateway REST', () => {
  const identity = new FakeIdentityClient();
  let app: INestApplication;
  const server = () => app.getHttpServer() as App;

  beforeAll(async () => {
    const env = loadEnv(gatewayEnv, {
      NODE_ENV: 'test',
      IDENTITY_GRPC_URL: '127.0.0.1:1',
      GAME_GRPC_URL: '127.0.0.1:1',
      PUBLIC_ORIGIN: ORIGIN,
      OTEL_EXPORTER_OTLP_ENDPOINT: 'http://127.0.0.1:4318',
      LOG_LEVEL: 'fatal',
    });
    app = await createTestServiceApp(gatewayEnv, env, {
      appModule: (e) => ({
        module: PermissionProbeModule,
        imports: [AppModule.forRoot(e)],
      }),
      configure: configureHttp,
      override: (m) => m.overrideProvider(IdentityClient).useValue(identity),
    });
    await app.init();
  });

  beforeEach(() => {
    identity.next = () =>
      Promise.resolve({ message: 'pong', respondedAt: '2026-12-20T10:00:00.000Z' });
    identity.completeError = null;
    identity.manageError = null;
  });

  /** Runs a whole sign-in and returns the session cookie pair (`meridian_session=…`). */
  async function signIn(code = 'code-1'): Promise<string> {
    const start = await request(server()).get('/api/auth/google?returnTo=/account').expect(302);
    const signInCookie = (cookieFrom(start, 'meridian_sign_in') ?? '').split(';')[0] ?? '';
    const state = new URL(start.headers.location ?? '').searchParams.get('state') ?? '';
    const done = await request(server())
      .get(`/api/auth/google/callback?code=${code}&state=${state}`)
      .set('Cookie', signInCookie)
      .expect(302);
    return (cookieFrom(done, 'meridian_session') ?? '').split(';')[0] ?? '';
  }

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
    expect(doc.paths).toHaveProperty('/api/me');
    expect(doc.paths).toHaveProperty('/api/auth/logout');
    // @ZodResponse names its schema `<id>_Output`; a plain @ApiResponse DTO keeps `<id>`.
    expect(Object.keys(doc.components.schemas)).toEqual(
      expect.arrayContaining(['PingResponse_Output', 'Me_Output', 'Problem']),
    );
  });

  it('serves the probes outside /api', async () => {
    await request(server()).get('/healthz').expect(200);
    await request(server()).get('/readyz').expect(200);
    await request(server()).get('/api/healthz').expect(404);
  });

  describe('authentication', () => {
    it('starts a sign-in: binds the state to the browser and redirects to the provider', async () => {
      const res = await request(server())
        .get('/api/auth/google?returnTo=/account&as=player1')
        .expect(302);

      expect(res.headers.location).toBe(
        'https://accounts.google.test/auth?state=state-1&return=%2Faccount&as=player1',
      );
      expect(cookieFrom(res, 'meridian_sign_in')).toMatch(
        /^meridian_sign_in=state-\d+; Max-Age=600; Path=\/api\/auth; Expires=.*; HttpOnly; Secure; SameSite=Lax$/,
      );
    });

    it('authentication › Session cookie is set on sign-in', async () => {
      const start = await request(server()).get('/api/auth/google?returnTo=/account').expect(302);
      const state = new URL(start.headers.location ?? '').searchParams.get('state') ?? '';

      const res = await request(server())
        .get(`/api/auth/google/callback?code=abc&state=${state}`)
        .set('Cookie', `meridian_sign_in=${state}`)
        .expect(302);

      expect(res.headers.location).toBe('/account');
      expect(cookieFrom(res, 'meridian_session')).toMatch(
        /^meridian_session=token-for-abc; Max-Age=\d+; Path=\/; Expires=.*; HttpOnly; Secure; SameSite=Lax$/,
      );
      expect(cookieFrom(res, 'meridian_sign_in')).toMatch(/^meridian_sign_in=; Path=\/api\/auth;/);
      expect(res.headers.location).not.toContain('token');
      expect(JSON.stringify(res.body ?? {})).not.toContain('token-for-abc');
    });

    it("passes Google's iss parameter on to identity (RFC 9207)", async () => {
      const start = await request(server()).get('/api/auth/google').expect(302);
      const state = new URL(start.headers.location ?? '').searchParams.get('state') ?? '';

      await request(server())
        .get(
          `/api/auth/google/callback?state=${state}&iss=https%3A%2F%2Faccounts.google.com&code=abc&scope=openid`,
        )
        .set('Cookie', `meridian_sign_in=${state}`)
        .expect(302);

      expect(identity.completions.at(-1)).toEqual({
        state,
        code: 'abc',
        iss: 'https://accounts.google.com',
      });
    });

    it('authentication › Callback from another browser is refused', async () => {
      const start = await request(server()).get('/api/auth/google').expect(302);
      const state = new URL(start.headers.location ?? '').searchParams.get('state') ?? '';

      const res = await request(server())
        .get(`/api/auth/google/callback?code=abc&state=${state}`)
        .expect(302);

      expect(res.headers.location).toBe('/sign-in?error=SIGN_IN_FAILED');
      expect(cookieFrom(res, 'meridian_session')).toBeUndefined();
    });

    it("authentication › Visitor cancels Google's consent screen", async () => {
      const res = await request(server())
        .get('/api/auth/google/callback?error=access_denied&state=state-1')
        .set('Cookie', 'meridian_sign_in=state-1')
        .expect(302);

      expect(res.headers.location).toBe('/sign-in?error=SIGN_IN_CANCELLED');
      expect(cookieFrom(res, 'meridian_session')).toBeUndefined();
    });

    it.each([
      ['SIGN_IN_EXPIRED', status.FAILED_PRECONDITION, 'SIGN_IN_EXPIRED'],
      ['EMAIL_NOT_VERIFIED', status.PERMISSION_DENIED, 'EMAIL_NOT_VERIFIED'],
      ['SIGN_IN_FAILED', status.UNAUTHENTICATED, 'SIGN_IN_FAILED'],
      ['SIGN_IN_FAILED', status.UNAVAILABLE, undefined],
    ])('sends a failed sign-in to the sign-in screen with %s', async (shown, code, errorCode) => {
      identity.completeError = grpcError(code, errorCode);

      const res = await request(server())
        .get('/api/auth/google/callback?code=abc&state=state-9')
        .set('Cookie', 'meridian_sign_in=state-9')
        .expect(302);

      expect(res.headers.location).toBe(`/sign-in?error=${shown}`);
    });

    it('authentication › Signed-in user reads their profile', async () => {
      const cookie = await signIn('profile');

      const res = await request(server()).get('/api/me').set('Cookie', cookie).expect(200);

      expect(MeResponseSchema.parse(res.body)).toEqual(user);
    });

    it('asks identity at most once per 30 seconds for the same session', async () => {
      const cookie = await signIn('cached');
      const before = identity.validations;

      await request(server()).get('/api/me').set('Cookie', cookie).expect(200);
      await request(server()).get('/api/me').set('Cookie', cookie).expect(200);

      expect(identity.validations - before).toBe(1);
    });

    it('authentication › Requests without a valid session are rejected', async () => {
      for (const cookie of [undefined, 'meridian_session=unknown']) {
        const req = request(server()).get('/api/me');
        const res = await (cookie ? req.set('Cookie', cookie) : req).expect(401);

        expect(res.headers['content-type']).toMatch(/^application\/problem\+json/);
        expect(ProblemSchema.parse(res.body)).toMatchObject({ code: 'NOT_AUTHENTICATED' });
      }
    });

    it('authentication › User signs out', async () => {
      const cookie = await signIn('bye');

      const res = await request(server())
        .post('/api/auth/logout')
        .set('Origin', ORIGIN)
        .set('Cookie', cookie)
        .expect(204);

      expect(cookieFrom(res, 'meridian_session')).toMatch(/^meridian_session=; Path=\/;/);
      await request(server()).get('/api/me').set('Cookie', cookie).expect(401);
    });

    it('signs out without a session too', async () => {
      await request(server()).post('/api/auth/logout').set('Origin', ORIGIN).expect(204);
    });

    it('authentication › Request from another origin is refused', async () => {
      const cookie = await signIn('csrf');

      for (const origin of ['https://evil.example', undefined]) {
        const req = request(server()).post('/api/auth/logout').set('Cookie', cookie);
        const res = await (origin ? req.set('Origin', origin) : req).expect(403);
        expect(ProblemSchema.parse(res.body)).toMatchObject({ code: 'ORIGIN_NOT_ALLOWED' });
      }
      await request(server()).get('/api/me').set('Cookie', cookie).expect(200);
    });
  });

  describe('access control', () => {
    const MANAGE = 'identity.permission.manage';
    const player = userWith(2, []);
    const admin = userWith(1, [MANAGE, 'character.sheet.create']);
    identity.usersByCode.set('admin', admin);
    identity.usersByCode.set('player', player);

    it("GET /api/me returns the session user's permissions", async () => {
      const cookie = await signIn('admin');

      const res = await request(server()).get('/api/me').set('Cookie', cookie).expect(200);

      expect(MeResponseSchema.parse(res.body).permissions).toEqual([
        MANAGE,
        'character.sheet.create',
      ]);
      expect(res.body).not.toHaveProperty('isAdmin');
    });

    it('access-control › Request without the permission is refused', async () => {
      const cookie = await signIn('player');

      const res = await request(server())
        .get('/api/probe/sheets')
        .set('Cookie', cookie)
        .expect(403);

      expect(ProblemSchema.parse(res.body)).toMatchObject({
        code: 'PERMISSION_REQUIRED',
        detail: expect.stringContaining('character.sheet.create') as string,
      });
      await request(server())
        .get('/api/probe/sheets')
        .set('Cookie', await signIn('admin'))
        .expect(200);
    });

    it('lists users for a holder of the manage permission', async () => {
      identity.listed = [
        { ...admin, lastSignedInAt: '2026-12-21T10:00:00.000Z' },
        { ...player, lastSignedInAt: '2026-12-21T09:00:00.000Z' },
      ];
      const cookie = await signIn('admin');

      const res = await request(server()).get('/api/users').set('Cookie', cookie).expect(200);

      expect(UserListResponseSchema.parse(res.body).users.map((u) => u.id)).toEqual([
        admin.id,
        player.id,
      ]);
    });

    it('refuses the users routes early without the manage permission', async () => {
      const cookie = await signIn('player');
      const before = identity.actorCalls.length;

      const list = await request(server()).get('/api/users').set('Cookie', cookie).expect(403);
      const grant = await request(server())
        .put(`/api/users/${player.id}/permissions/character.sheet.create`)
        .set('Origin', ORIGIN)
        .set('Cookie', cookie)
        .expect(403);

      for (const res of [list, grant]) {
        expect(ProblemSchema.parse(res.body).code).toBe('PERMISSION_REQUIRED');
      }
      expect(identity.actorCalls.length).toBe(before);
    });

    it("access-control › Caller's permissions reach the service", async () => {
      const cookie = await signIn('admin');

      await request(server())
        .put(`/api/users/${player.id}/permissions/character.sheet.create`)
        .set('Origin', ORIGIN)
        .set('Cookie', cookie)
        .expect(204);

      const last = identity.actorCalls.at(-1);
      expect(last?.call).toBe('grant');
      expect(last?.args).toEqual([player.id, 'character.sheet.create']);
      expect(last?.actor.userId).toBe(admin.id);
      expect(last?.actor.can(MANAGE)).toBe(true);
      expect(last?.actor.can('character.sheet.delete')).toBe(false);
    });

    it("applies a grant and a revoke to the user's next request through this gateway", async () => {
      const playerCookie = await signIn('player');
      await request(server()).get('/api/me').set('Cookie', playerCookie).expect(200);
      const adminCookie = await signIn('admin');
      const path = `/api/users/${player.id}/permissions/character.sheet.create`;

      await request(server())
        .put(path)
        .set('Origin', ORIGIN)
        .set('Cookie', adminCookie)
        .expect(204);
      const granted = await request(server())
        .get('/api/me')
        .set('Cookie', playerCookie)
        .expect(200);
      expect(MeResponseSchema.parse(granted.body).permissions).toEqual(['character.sheet.create']);

      await request(server())
        .delete(path)
        .set('Origin', ORIGIN)
        .set('Cookie', adminCookie)
        .expect(204);
      const revoked = await request(server())
        .get('/api/me')
        .set('Cookie', playerCookie)
        .expect(200);
      expect(MeResponseSchema.parse(revoked.body).permissions).toEqual([]);
    });

    it("maps identity's refusals to problem+json", async () => {
      const cookie = await signIn('admin');
      const cases: [status, string, number][] = [
        [status.INVALID_ARGUMENT, 'UNKNOWN_PERMISSION', 400],
        [status.INVALID_ARGUMENT, 'PERMISSION_NOT_GRANTABLE', 400],
        [status.NOT_FOUND, 'USER_NOT_FOUND', 404],
        [status.PERMISSION_DENIED, 'PERMISSION_REQUIRED', 403],
      ];
      for (const [grpcStatus, code, http] of cases) {
        identity.manageError = grpcError(grpcStatus, code);
        const res = await request(server())
          .put(`/api/users/${player.id}/permissions/character.sheet.create`)
          .set('Origin', ORIGIN)
          .set('Cookie', cookie)
          .expect(http);
        expect(ProblemSchema.parse(res.body).code).toBe(code);
      }
    });

    it("refuses a bad user id and a grant without the app's Origin", async () => {
      const cookie = await signIn('admin');

      const bad = await request(server())
        .put('/api/users/not-a-uuid/permissions/character.sheet.create')
        .set('Origin', ORIGIN)
        .set('Cookie', cookie)
        .expect(400);
      expect(ProblemSchema.parse(bad.body).code).toBe('VALIDATION_FAILED');

      await request(server())
        .delete(`/api/users/${player.id}/permissions/character.sheet.create`)
        .set('Cookie', cookie)
        .expect(403);
    });

    it('documents the users routes in OpenAPI', async () => {
      const res = await request(server()).get('/api/docs-json').expect(200);
      const paths = Object.keys((res.body as { paths: Record<string, unknown> }).paths);
      expect(paths).toEqual(
        expect.arrayContaining(['/api/users', '/api/users/{userId}/permissions/{permission}']),
      );
    });
  });
});
