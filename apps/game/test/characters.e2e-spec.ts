import { Metadata } from '@grpc/grpc-js';
import { protoFile, protoRoot } from '@meridian/contracts';
import {
  CAMPAIGN_SERVICE_NAME,
  MERIDIAN_GAME_V1_PACKAGE_NAME,
  type CampaignServiceClient,
} from '@meridian/contracts/game/v1/campaign_service';
import {
  CHARACTER_SERVICE_NAME,
  SheetAccess,
  SheetStatus,
  type CharacterServiceClient,
  type SetPowerReserveRequest,
  type SheetContent,
} from '@meridian/contracts/game/v1/character_service';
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
import { InMemorySheetRepository } from '../src/modules/characters/application/ports/__fakes__/in-memory-sheet.repository.js';
import { SheetRepository } from '../src/modules/characters/application/ports/sheet.repository.js';

// CharacterService wired as in production, with both repositories faked (backend-testing); the
// Prisma adapters pass the same contract suites against Postgres in their Testcontainers tests.
const GRPC_PORT = 50_162;
const gmId = '00000000-0000-7000-8000-0000000000a1';
const playerId = '00000000-0000-7000-8000-0000000000b1';
const strangerId = '00000000-0000-7000-8000-0000000000d1';

const blank = (heroName: string): SheetContent => ({
  heroName,
  realName: '',
  brawler: 0,
  stuntman: 0,
  tactician: 0,
  symbol: 0,
  powerReserve: 0,
  origin: '',
  abilities: '',
  limitations: '',
  signatureMoves: [],
  alliesAndEnemies: [],
});

describe('game gRPC: CharacterService', () => {
  let app: INestApplication;
  let grpc: ClientGrpcProxy;
  let campaigns: CampaignServiceClient;
  let sheets: CharacterServiceClient;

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
        m
          .overrideProvider(CampaignRepository)
          .useValue(new InMemoryCampaignRepository())
          .overrideProvider(SheetRepository)
          .useValue(new InMemorySheetRepository()),
    });
    await app.startAllMicroservices();
    await app.init();

    grpc = ClientProxyFactory.create({
      transport: Transport.GRPC,
      options: {
        package: MERIDIAN_GAME_V1_PACKAGE_NAME,
        protoPath: [
          protoFile('meridian/game/v1/campaign_service.proto'),
          protoFile('meridian/game/v1/character_service.proto'),
        ],
        url: `127.0.0.1:${GRPC_PORT}`,
        loader: { includeDirs: [protoRoot] },
      },
    });
    campaigns = grpc.getService<CampaignServiceClient>(CAMPAIGN_SERVICE_NAME);
    sheets = grpc.getService<CharacterServiceClient>(CHARACTER_SERVICE_NAME);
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
  const asGm = () => actor(gmId, ['game.campaign.create']);
  const asPlayer = () => actor(playerId);

  function grpcErrorOf(call: Promise<unknown>) {
    return call.then(
      () => ({ code: -1, errorCode: undefined as unknown }),
      (e: unknown) => {
        const err = e as { code: number; metadata?: Metadata };
        return { code: err.code, errorCode: err.metadata?.get('meridian-error-code')[0] };
      },
    );
  }

  /** A campaign of the GM's that the player has joined; returns its id. */
  async function campaignWithPlayer(): Promise<string> {
    const { campaign } = await firstValueFrom(
      campaigns.createCampaign({ name: 'Meridian' }, asGm()),
    );
    await firstValueFrom(
      campaigns.joinCampaign({ inviteCode: campaign?.inviteCode ?? '' }, asPlayer()),
    );
    return campaign?.id ?? '';
  }

  it('creates, assigns, edits, refuses a stale save, and hides the sheet from a removed player', async () => {
    const campaignId = await campaignWithPlayer();

    const created = await firstValueFrom(
      sheets.createSheet({ campaignId, content: blank(' Sketch ') }, asGm()),
    );
    const sheetId = created.sheet?.id ?? '';
    expect(created.sheet).toMatchObject({
      status: SheetStatus.SHEET_STATUS_ACTIVE,
      version: 1,
      myAccess: SheetAccess.SHEET_ACCESS_MANAGE,
      content: { heroName: 'Sketch' },
    });
    expect(created.sheet?.assignee).toBeUndefined();

    const assigned = await firstValueFrom(
      sheets.assignSheet({ sheetId, assigneeUserId: playerId }, asGm()),
    );
    expect(assigned.sheet?.assignee).toEqual({ userId: playerId, isMember: true });

    const mine = await firstValueFrom(sheets.getSheet({ sheetId }, asPlayer()));
    expect(mine.sheet?.myAccess).toBe(SheetAccess.SHEET_ACCESS_EDIT);
    const updated = await firstValueFrom(
      sheets.updateSheet(
        {
          sheetId,
          expectedVersion: 2,
          content: {
            ...blank('Sketch'),
            realName: 'Рен Оказакі',
            symbol: -1,
            signatureMoves: ['Ink'],
          },
        },
        asPlayer(),
      ),
    );
    expect(updated.sheet?.version).toBe(3);
    expect(updated.sheet?.content).toMatchObject({ realName: 'Рен Оказакі', symbol: -1 });

    await expect(
      grpcErrorOf(
        firstValueFrom(
          sheets.updateSheet({ sheetId, expectedVersion: 2, content: blank('GM') }, asGm()),
        ),
      ),
    ).resolves.toEqual({ code: 10, errorCode: 'SHEET_VERSION_CONFLICT' }); // ABORTED

    const reserve = await firstValueFrom(
      sheets.setPowerReserve({ sheetId, level: 2, reason: 'Бій з Чемпіоном' }, asPlayer()),
    );
    expect(reserve.sheet?.content?.powerReserve).toBe(2);

    const listed = await firstValueFrom(sheets.listSheets({ campaignId }, asGm()));
    expect(listed.sheets).toMatchObject([
      { heroName: 'Sketch', brawler: 0, stuntman: 0, tactician: 0, symbol: -1, powerReserve: 2 },
    ]);

    await firstValueFrom(campaigns.removeMember({ campaignId, userId: playerId }, asGm()));
    await expect(
      grpcErrorOf(firstValueFrom(sheets.getSheet({ sheetId }, asPlayer()))),
    ).resolves.toEqual({ code: 5, errorCode: 'SHEET_NOT_FOUND' }); // NOT_FOUND
    const forGm = await firstValueFrom(sheets.getSheet({ sheetId }, asGm()));
    expect(forGm.sheet?.assignee).toEqual({ userId: playerId, isMember: false });

    const archived = await firstValueFrom(
      sheets.setSheetStatus({ sheetId, status: SheetStatus.SHEET_STATUS_ARCHIVED }, asGm()),
    );
    expect(archived.sheet?.status).toBe(SheetStatus.SHEET_STATUS_ARCHIVED);
    await firstValueFrom(sheets.deleteSheet({ sheetId }, asGm()));
    await expect(
      grpcErrorOf(firstValueFrom(sheets.getSheet({ sheetId }, asGm()))),
    ).resolves.toEqual({ code: 5, errorCode: 'SHEET_NOT_FOUND' });
  });

  it('sets the power reserve with or without a reason, and refuses a long one', async () => {
    const campaignId = await campaignWithPlayer();
    const { sheet } = await firstValueFrom(
      sheets.createSheet({ campaignId, content: blank('S') }, asGm()),
    );
    const sheetId = sheet?.id ?? '';

    // An older gateway sends no reason: on the wire that is the same as an empty one.
    const older = { sheetId, level: 1 } as SetPowerReserveRequest;
    const set = await firstValueFrom(sheets.setPowerReserve(older, asGm()));
    expect(set.sheet).toMatchObject({ version: 2, content: { powerReserve: 1 } });

    await expect(
      grpcErrorOf(
        firstValueFrom(
          sheets.setPowerReserve({ sheetId, level: 3, reason: 'я'.repeat(301) }, asGm()),
        ),
      ),
    ).resolves.toEqual({ code: 3, errorCode: 'VALIDATION_FAILED' }); // INVALID_ARGUMENT
    const after = await firstValueFrom(sheets.getSheet({ sheetId }, asGm()));
    expect(after.sheet?.content?.powerReserve).toBe(1);
  });

  it('reports errors with their status and code', async () => {
    const campaignId = await campaignWithPlayer();
    const { sheet } = await firstValueFrom(
      sheets.createSheet({ campaignId, content: blank('S') }, asGm()),
    );
    const sheetId = sheet?.id ?? '';

    await expect(
      grpcErrorOf(firstValueFrom(sheets.listSheets({ campaignId }, new Metadata()))),
    ).resolves.toEqual({ code: 16, errorCode: 'NOT_AUTHENTICATED' }); // UNAUTHENTICATED
    await expect(
      grpcErrorOf(firstValueFrom(sheets.listSheets({ campaignId }, actor(strangerId)))),
    ).resolves.toEqual({ code: 5, errorCode: 'CAMPAIGN_NOT_FOUND' });
    await expect(
      grpcErrorOf(firstValueFrom(sheets.assignSheet({ sheetId, assigneeUserId: gmId }, asGm()))),
    ).resolves.toEqual({ code: 9, errorCode: 'NOT_A_PLAYER' }); // FAILED_PRECONDITION
    await expect(
      grpcErrorOf(firstValueFrom(sheets.createSheet({ campaignId, content: blank('  ') }, asGm()))),
    ).resolves.toEqual({ code: 3, errorCode: 'VALIDATION_FAILED' }); // INVALID_ARGUMENT
    await firstValueFrom(sheets.createSheet({ campaignId, content: blank('Mine') }, asPlayer()));
    await expect(
      grpcErrorOf(
        firstValueFrom(sheets.createSheet({ campaignId, content: blank('Two') }, asPlayer())),
      ),
    ).resolves.toEqual({ code: 6, errorCode: 'ACTIVE_SHEET_EXISTS' }); // ALREADY_EXISTS
    const own = (await firstValueFrom(sheets.listSheets({ campaignId }, asPlayer()))).sheets[0];
    await expect(
      grpcErrorOf(firstValueFrom(sheets.deleteSheet({ sheetId: own?.id ?? '' }, asPlayer()))),
    ).resolves.toEqual({ code: 7, errorCode: 'CAMPAIGN_GM_REQUIRED' }); // PERMISSION_DENIED
  });
});
