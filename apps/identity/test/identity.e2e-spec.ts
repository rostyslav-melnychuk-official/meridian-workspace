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

// The gRPC entry point wired as in production, with the repository faked (backend-testing). The
// Prisma adapter has its own Testcontainers test; Prisma connects lazily, so nothing here does.
const GRPC_PORT = 50_151;

describe('identity gRPC', () => {
  const pings = new InMemoryPingRepository();
  let app: INestApplication;
  let grpc: ClientGrpcProxy;
  let identity: IdentityServiceClient;

  beforeAll(async () => {
    const env = loadEnv(identityEnv, {
      DATABASE_URL: 'postgresql://identity:unused@127.0.0.1:1/identity',
      OTEL_EXPORTER_OTLP_ENDPOINT: 'http://127.0.0.1:4318',
      GRPC_PORT: String(GRPC_PORT),
      LOG_LEVEL: 'fatal',
    });
    app = await createTestServiceApp(identityEnv, env, {
      appModule: (e) => AppModule.forRoot(e),
      configure: (a) => {
        a.connectMicroservice(identityGrpcOptions(GRPC_PORT), { inheritAppConfig: true });
      },
      override: (m) => m.overrideProvider(PingRepository).useValue(pings),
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
});
