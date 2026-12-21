import { Metadata } from '@grpc/grpc-js';
import { protoFile, protoRoot } from '@meridian/contracts';
import {
  IDENTITY_SERVICE_NAME,
  MERIDIAN_IDENTITY_V1_PACKAGE_NAME,
  type IdentityServiceClient,
} from '@meridian/contracts/identity/v1/identity_service';
import { ALL_PERMISSIONS } from '@meridian/permissions';
import { loadEnv } from '@meridian/service-kit';
import { createTestServiceApp } from '@meridian/service-kit/testing';
import type { INestApplication } from '@nestjs/common';
import { ClientProxyFactory, Transport, type ClientGrpcProxy } from '@nestjs/microservices';
import { firstValueFrom } from 'rxjs';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { AppModule } from '../src/app.module.js';
import { identityEnv } from '../src/config/env.js';
import { identityGrpcOptions } from '../src/grpc-options.js';
import { InMemoryPingRepository } from '../src/modules/ping/application/ports/__fakes__/in-memory-ping.repository.js';
import { PingRepository } from '../src/modules/ping/application/ports/ping.repository.js';
import {
  InMemoryIdentityData,
  InMemoryPermissionGrantRepository,
  InMemorySessionRepository,
  InMemorySignInStore,
  InMemoryUserRepository,
} from '../src/modules/users/application/ports/__fakes__/in-memory-identity.store.js';
import { PermissionGrantRepository } from '../src/modules/users/application/ports/permission-grant.repository.js';
import { SessionRepository } from '../src/modules/users/application/ports/session.repository.js';
import { SignInStore } from '../src/modules/users/application/ports/sign-in.store.js';
import { UserRepository } from '../src/modules/users/application/ports/user.repository.js';

// The gRPC entry point wired as in production, with the repositories faked (backend-testing) and
// the fake sign-in provider. The Prisma adapters have their own Testcontainers tests; Prisma
// connects lazily, so nothing here does.
const GRPC_PORT = 50_151;

describe('identity gRPC', () => {
  const pings = new InMemoryPingRepository();
  const data = new InMemoryIdentityData();
  let app: INestApplication;
  let grpc: ClientGrpcProxy;
  let identity: IdentityServiceClient;

  beforeAll(async () => {
    const env = loadEnv(identityEnv, {
      DATABASE_URL: 'postgresql://identity:unused@127.0.0.1:1/identity',
      OTEL_EXPORTER_OTLP_ENDPOINT: 'http://127.0.0.1:4318',
      GRPC_PORT: String(GRPC_PORT),
      LOG_LEVEL: 'fatal',
      NODE_ENV: 'test',
      OAUTH_PROVIDER: 'fake',
      OAUTH_REDIRECT_URL: 'http://localhost:8080/api/auth/google/callback',
      ADMIN_EMAIL: 'admin@test.meridian.local',
    });
    app = await createTestServiceApp(identityEnv, env, {
      appModule: (e) => AppModule.forRoot(e),
      configure: (a) => {
        a.connectMicroservice(identityGrpcOptions(GRPC_PORT), { inheritAppConfig: true });
      },
      override: (m) =>
        m
          .overrideProvider(PingRepository)
          .useValue(pings)
          .overrideProvider(UserRepository)
          .useValue(new InMemoryUserRepository(data))
          .overrideProvider(SessionRepository)
          .useValue(new InMemorySessionRepository(data))
          .overrideProvider(SignInStore)
          .useValue(new InMemorySignInStore(data))
          .overrideProvider(PermissionGrantRepository)
          .useValue(new InMemoryPermissionGrantRepository(data)),
    });
    await app.startAllMicroservices();
    await app.init();

    grpc = ClientProxyFactory.create({
      transport: Transport.GRPC,
      options: {
        package: MERIDIAN_IDENTITY_V1_PACKAGE_NAME,
        protoPath: protoFile('meridian/identity/v1/identity_service.proto'),
        url: `127.0.0.1:${GRPC_PORT}`,
        loader: { includeDirs: [protoRoot] },
      },
    });
    identity = grpc.getService<IdentityServiceClient>(IDENTITY_SERVICE_NAME);
  });

  afterAll(async () => {
    grpc.close();
    await app.close();
  });

  it('Ping answers with the stored message and when it answered', async () => {
    pings.setMessage('pong');

    const res = await firstValueFrom(identity.ping({}));

    expect(res.message).toBe('pong');
    expect(res.respondedAt).toBeInstanceOf(Date);
  });

  it('Ping fails with INTERNAL when the database holds no message', async () => {
    pings.setMessage(null);

    const err: unknown = await firstValueFrom(identity.ping({})).catch((e: unknown) => e);

    expect(err).toMatchObject({ code: 13 }); // INTERNAL
  });

  /** The `code` the fake provider put in its redirect to the callback. */
  function codeFrom(authorizationUrl: string): string {
    return new URL(authorizationUrl).searchParams.get('code') ?? '';
  }

  function grpcErrorOf(call: Promise<unknown>) {
    return call.then(
      () => ({ code: -1, errorCode: undefined as unknown }),
      (e: unknown) => {
        const err = e as { code: number; metadata?: Metadata };
        return { code: err.code, errorCode: err.metadata?.get('meridian-error-code')[0] };
      },
    );
  }

  it('signs in through the fake provider, validates the session and signs out', async () => {
    const start = await firstValueFrom(
      identity.startSignIn({ returnTo: '/account', loginHint: 'player1' }),
    );
    expect(start.authorizationUrl).toMatch(
      /^http:\/\/localhost:8080\/api\/auth\/google\/callback\?/,
    );

    const done = await firstValueFrom(
      identity.completeSignIn({ state: start.state, code: codeFrom(start.authorizationUrl) }),
    );
    expect(done).toMatchObject({
      returnTo: '/account',
      user: { displayName: 'Player1', email: 'player1@test.meridian.local' },
    });
    expect(done.sessionToken).toMatch(/^[A-Za-z0-9_-]{43}$/);

    const session = await firstValueFrom(
      identity.validateSession({ sessionToken: done.sessionToken }),
    );
    expect(session.user?.id).toBe(done.user?.id);
    expect(session.expiresAt).toBeInstanceOf(Date);

    await firstValueFrom(identity.signOut({ sessionToken: done.sessionToken }));
    await expect(
      grpcErrorOf(firstValueFrom(identity.validateSession({ sessionToken: done.sessionToken }))),
    ).resolves.toEqual({ code: 16, errorCode: 'NOT_AUTHENTICATED' }); // UNAUTHENTICATED
  });

  it('reports sign-in failures with their status and code', async () => {
    await expect(
      grpcErrorOf(firstValueFrom(identity.completeSignIn({ state: 'unknown', code: 'fake:x' }))),
    ).resolves.toEqual({ code: 9, errorCode: 'SIGN_IN_EXPIRED' }); // FAILED_PRECONDITION

    const unverified = await firstValueFrom(
      identity.startSignIn({ returnTo: '/', loginHint: 'unverified-bob' }),
    );
    await expect(
      grpcErrorOf(
        firstValueFrom(
          identity.completeSignIn({
            state: unverified.state,
            code: codeFrom(unverified.authorizationUrl),
          }),
        ),
      ),
    ).resolves.toEqual({ code: 7, errorCode: 'EMAIL_NOT_VERIFIED' }); // PERMISSION_DENIED

    const refused = await firstValueFrom(identity.startSignIn({ returnTo: '/' }));
    await expect(
      grpcErrorOf(firstValueFrom(identity.completeSignIn({ state: refused.state, code: 'bad' }))),
    ).resolves.toEqual({ code: 16, errorCode: 'SIGN_IN_FAILED' }); // UNAUTHENTICATED
  });

  /** Signs `name` in through the fake provider; returns the session token and user id. */
  async function signIn(name: string) {
    const start = await firstValueFrom(identity.startSignIn({ returnTo: '/', loginHint: name }));
    const done = await firstValueFrom(
      identity.completeSignIn({ state: start.state, code: codeFrom(start.authorizationUrl) }),
    );
    return {
      token: done.sessionToken,
      userId: done.user?.id ?? '',
      // proto-loader leaves an empty repeated field out, whatever the generated type says.
      permissions: done.user?.permissions ?? [],
    };
  }

  /** Metadata the gateway sends for a user: id plus their (claimed) permissions. */
  function actor(userId: string, permissions: readonly string[] = []): Metadata {
    const metadata = new Metadata();
    metadata.set('x-user-id', userId);
    metadata.set('x-user-permissions', permissions.join(','));
    return metadata;
  }

  it('gives the admin every permission and lets them grant and revoke for another user', async () => {
    const admin = await signIn('admin');
    expect(admin.permissions).toEqual(ALL_PERMISSIONS);
    const player = await signIn('player2');
    expect(player.permissions).toEqual([]);
    const asAdmin = actor(admin.userId, ALL_PERMISSIONS);

    await firstValueFrom(
      identity.grantPermission(
        { userId: player.userId, permission: 'character.sheet.create' },
        asAdmin,
      ),
    );
    const validated = await firstValueFrom(
      identity.validateSession({ sessionToken: player.token }),
    );
    expect(validated.user?.permissions).toEqual(['character.sheet.create']);

    const listed = await firstValueFrom(identity.listUsers({}, asAdmin));
    expect(listed.users.find((u) => u.id === player.userId)?.permissions).toEqual([
      'character.sheet.create',
    ]);

    await firstValueFrom(
      identity.revokePermission(
        { userId: player.userId, permission: 'character.sheet.create' },
        asAdmin,
      ),
    );
    const after = await firstValueFrom(identity.validateSession({ sessionToken: player.token }));
    expect(after.user?.permissions ?? []).toEqual([]);
  });

  it('gives any signed-in caller profiles without email, and refuses calls without an actor', async () => {
    const gm = await signIn('profile-gm');
    const player = await signIn('profile-player');

    const res = await firstValueFrom(
      identity.getUserProfiles({ userIds: [gm.userId, gm.userId] }, actor(player.userId)),
    );

    expect(res.profiles).toHaveLength(1);
    expect(res.profiles[0]?.id).toBe(gm.userId);
    expect(res.profiles[0]?.displayName).toBeTruthy();
    expect(Object.keys(res.profiles[0] ?? {})).not.toContain('email');
    await expect(
      grpcErrorOf(firstValueFrom(identity.getUserProfiles({ userIds: [] }, new Metadata()))),
    ).resolves.toEqual({ code: 16, errorCode: 'NOT_AUTHENTICATED' }); // UNAUTHENTICATED
  });

  it('refuses permission management to non-managers and to calls without an actor', async () => {
    const player = await signIn('player3');

    // Claiming the permission in metadata isn't enough: identity reads its own grants.
    await expect(
      grpcErrorOf(
        firstValueFrom(
          identity.listUsers({}, actor(player.userId, ['identity.permission.manage'])),
        ),
      ),
    ).resolves.toEqual({ code: 7, errorCode: 'PERMISSION_REQUIRED' }); // PERMISSION_DENIED
    await expect(
      grpcErrorOf(
        firstValueFrom(
          identity.grantPermission(
            { userId: player.userId, permission: 'character.sheet.create' },
            actor(player.userId),
          ),
        ),
      ),
    ).resolves.toEqual({ code: 7, errorCode: 'PERMISSION_REQUIRED' });
    await expect(
      grpcErrorOf(firstValueFrom(identity.listUsers({}, new Metadata()))),
    ).resolves.toEqual({ code: 16, errorCode: 'NOT_AUTHENTICATED' }); // UNAUTHENTICATED
  });

  it('reports grant errors with their status and code', async () => {
    const admin = await signIn('admin');
    const player = await signIn('player4');
    const asAdmin = actor(admin.userId);
    const grant = (userId: string, permission: string) =>
      grpcErrorOf(firstValueFrom(identity.grantPermission({ userId, permission }, asAdmin)));

    await expect(grant(player.userId, 'character.sheet.fly')).resolves.toEqual({
      code: 3, // INVALID_ARGUMENT
      errorCode: 'UNKNOWN_PERMISSION',
    });
    await expect(grant(player.userId, 'identity.permission.manage')).resolves.toEqual({
      code: 3,
      errorCode: 'PERMISSION_NOT_GRANTABLE',
    });
    await expect(
      grant('00000000-0000-7000-8000-00000000ffff', 'character.sheet.create'),
    ).resolves.toEqual({ code: 5, errorCode: 'USER_NOT_FOUND' }); // NOT_FOUND
  });
});
