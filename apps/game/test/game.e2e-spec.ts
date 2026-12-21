import { Metadata } from '@grpc/grpc-js';
import { protoFile, protoRoot } from '@meridian/contracts';
import {
  CAMPAIGN_SERVICE_NAME,
  MERIDIAN_GAME_V1_PACKAGE_NAME,
  Membership,
  type CampaignServiceClient,
} from '@meridian/contracts/game/v1/campaign_service';
import { loadEnv } from '@meridian/service-kit';
import { createTestServiceApp } from '@meridian/service-kit/testing';
import type { INestApplication } from '@nestjs/common';
import { ClientProxyFactory, Transport, type ClientGrpcProxy } from '@nestjs/microservices';
import { firstValueFrom } from 'rxjs';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { AppModule } from '../src/app.module.js';
import { gameEnv } from '../src/config/env.js';
import { gameGrpcOptions } from '../src/grpc-options.js';
import { InMemoryCampaignRepository } from '../src/modules/campaigns/application/ports/__fakes__/in-memory-campaign.repository.js';
import { CampaignRepository } from '../src/modules/campaigns/application/ports/campaign.repository.js';

// The gRPC entry point wired as in production, with the repository faked (backend-testing). The
// Prisma adapter passes the same contract suite against Postgres in its Testcontainers test;
// Prisma connects lazily, so nothing here does.
const GRPC_PORT = 50_161;
const gmId = '00000000-0000-7000-8000-0000000000a1';
const playerId = '00000000-0000-7000-8000-0000000000b1';
const strangerId = '00000000-0000-7000-8000-0000000000d1';

describe('game gRPC: CampaignService', () => {
  let app: INestApplication;
  let grpc: ClientGrpcProxy;
  let campaigns: CampaignServiceClient;

  beforeAll(async () => {
    const env = loadEnv(gameEnv, {
      DATABASE_URL: 'postgresql://game:unused@127.0.0.1:1/game',
      OTEL_EXPORTER_OTLP_ENDPOINT: 'http://127.0.0.1:4318',
      GRPC_PORT: String(GRPC_PORT),
      LOG_LEVEL: 'fatal',
      NODE_ENV: 'test',
    });
    app = await createTestServiceApp(gameEnv, env, {
      appModule: (e) => AppModule.forRoot(e),
      configure: (a) => {
        a.connectMicroservice(gameGrpcOptions(GRPC_PORT), { inheritAppConfig: true });
      },
      override: (m) =>
        m.overrideProvider(CampaignRepository).useValue(new InMemoryCampaignRepository()),
    });
    await app.startAllMicroservices();
    await app.init();

    grpc = ClientProxyFactory.create({
      transport: Transport.GRPC,
      options: {
        package: MERIDIAN_GAME_V1_PACKAGE_NAME,
        protoPath: protoFile('meridian/game/v1/campaign_service.proto'),
        url: `127.0.0.1:${GRPC_PORT}`,
        loader: { includeDirs: [protoRoot] },
      },
    });
    campaigns = grpc.getService<CampaignServiceClient>(CAMPAIGN_SERVICE_NAME);
  });

  afterAll(async () => {
    grpc.close();
    await app.close();
  });

  function actor(userId: string, permissions: readonly string[] = []): Metadata {
    const metadata = new Metadata();
    metadata.set('x-user-id', userId);
    metadata.set('x-user-permissions', permissions.join(','));
    return metadata;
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

  const asGm = () => actor(gmId, ['game.campaign.create']);

  it('creates, joins through the code, lists for both users and removes a player', async () => {
    const created = await firstValueFrom(
      campaigns.createCampaign({ name: ' Нові герої ' }, asGm()),
    );
    const campaign = created.campaign;
    expect(campaign?.name).toBe('Нові герої');
    expect(campaign?.myMembership).toBe(Membership.MEMBERSHIP_GM);
    const code = campaign?.inviteCode ?? '';
    expect(code).toMatch(/^[A-Za-z0-9_-]{22}$/);
    const id = campaign?.id ?? '';

    const preview = await firstValueFrom(
      campaigns.getInvite({ inviteCode: code }, actor(playerId)),
    );
    expect(preview).toEqual({
      campaignId: id,
      campaignName: 'Нові герої',
      gmUserId: gmId,
      alreadyMember: false,
    });
    await expect(
      firstValueFrom(campaigns.joinCampaign({ inviteCode: code }, actor(playerId))),
    ).resolves.toEqual({ campaignId: id });

    const forPlayer = await firstValueFrom(
      campaigns.getCampaign({ campaignId: id }, actor(playerId)),
    );
    expect(forPlayer.campaign?.inviteCode).toBeUndefined();
    expect(forPlayer.campaign?.members.map((m) => [m.userId, m.membership])).toEqual([
      [gmId, Membership.MEMBERSHIP_GM],
      [playerId, Membership.MEMBERSHIP_PLAYER],
    ]);
    for (const who of [asGm(), actor(playerId)]) {
      const listed = await firstValueFrom(campaigns.listMyCampaigns({}, who));
      expect(listed.campaigns.map((c) => [c.id, c.memberCount])).toEqual([[id, 2]]);
    }

    await firstValueFrom(campaigns.removeMember({ campaignId: id, userId: playerId }, asGm()));
    const afterRemoval = await firstValueFrom(campaigns.listMyCampaigns({}, actor(playerId)));
    // proto-loader decodes an empty repeated field as undefined, whatever the generated type says.
    const remaining = afterRemoval.campaigns as typeof afterRemoval.campaigns | undefined;
    expect(remaining ?? []).toEqual([]);
  });

  it('reports errors with their status and code', async () => {
    const created = await firstValueFrom(campaigns.createCampaign({ name: 'Errors' }, asGm()));
    const id = created.campaign?.id ?? '';

    await expect(
      grpcErrorOf(firstValueFrom(campaigns.listMyCampaigns({}, new Metadata()))),
    ).resolves.toEqual({ code: 16, errorCode: 'NOT_AUTHENTICATED' }); // UNAUTHENTICATED
    await expect(
      grpcErrorOf(firstValueFrom(campaigns.getCampaign({ campaignId: id }, actor(strangerId)))),
    ).resolves.toEqual({ code: 5, errorCode: 'CAMPAIGN_NOT_FOUND' }); // NOT_FOUND
    await expect(
      grpcErrorOf(firstValueFrom(campaigns.removeMember({ campaignId: id, userId: gmId }, asGm()))),
    ).resolves.toEqual({ code: 9, errorCode: 'GM_CANNOT_LEAVE' }); // FAILED_PRECONDITION
    await expect(
      grpcErrorOf(firstValueFrom(campaigns.createCampaign({ name: 'x' }, actor(playerId)))),
    ).resolves.toEqual({ code: 7, errorCode: 'PERMISSION_REQUIRED' }); // PERMISSION_DENIED
    await expect(
      grpcErrorOf(firstValueFrom(campaigns.createCampaign({ name: '  ' }, asGm()))),
    ).resolves.toEqual({ code: 3, errorCode: 'VALIDATION_FAILED' }); // INVALID_ARGUMENT
    await expect(
      grpcErrorOf(firstValueFrom(campaigns.joinCampaign({ inviteCode: 'nope' }, actor(playerId)))),
    ).resolves.toEqual({ code: 5, errorCode: 'INVITE_NOT_FOUND' });
  });
});
