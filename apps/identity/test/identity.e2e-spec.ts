import type { Metadata } from '@grpc/grpc-js';
import { protoFile, protoRoot } from '@meridian/contracts';
import {
  IDENTITY_SERVICE_NAME,
  MERIDIAN_IDENTITY_V1_PACKAGE_NAME,
  type IdentityServiceClient,
} from '@meridian/contracts/identity/v1/identity_service';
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
  InMemorySessionRepository,
  InMemorySignInStore,
  InMemoryUserRepository,
} from '../src/modules/users/application/ports/__fakes__/in-memory-identity.store.js';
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
          .useValue(new InMemorySignInStore(data)),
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
});
