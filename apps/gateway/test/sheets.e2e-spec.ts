import { status } from '@grpc/grpc-js';
import {
  ProblemSchema,
  SheetDetailSchema,
  SheetListResponseSchema,
  type MeResponse,
  type SheetContent,
  type SheetStatus,
} from '@meridian/api-schemas';
import { loadEnv, type Actor } from '@meridian/service-kit';
import { createTestServiceApp } from '@meridian/service-kit/testing';
import type { INestApplication } from '@nestjs/common';
import request from 'supertest';
import type { App } from 'supertest/types.js';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { AppModule } from '../src/app.module.js';
import { gatewayEnv } from '../src/config/env.js';
import { configureHttp } from '../src/configure-http.js';
import {
  CharacterClient,
  type GameSheet,
  type GameSheetSummary,
} from '../src/infrastructure/game/character.client.js';
import { IdentityClient } from '../src/infrastructure/identity/identity.client.js';
import { FakeIdentityClient, grpcError } from './support/fake-identity.client.js';

// /api/campaigns/{id}/sheets and /api/sheets wired as in production, with game and identity faked.

const ORIGIN = 'http://localhost:8080';
const CAMPAIGN_ID = '0193f4a0-0000-7000-8000-0000000000c1';
const SHEET_ID = '0193f4a0-0000-7000-8000-0000000000f1';

const gm: MeResponse = {
  id: '0193f4a0-0000-7000-8000-000000000011',
  displayName: 'Майстер',
  email: 'gm@example.com',
  permissions: ['game.campaign.create'],
};
const player: MeResponse = {
  id: '0193f4a0-0000-7000-8000-000000000012',
  displayName: 'Чемпіон',
  email: 'player@example.com',
  avatarUrl: 'https://lh3.googleusercontent.com/p',
  permissions: [],
};
const goneId = '0193f4a0-0000-7000-8000-000000000013';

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

const sheet = (change: Partial<GameSheet> = {}): GameSheet => ({
  id: SHEET_ID,
  campaignId: CAMPAIGN_ID,
  status: 'active',
  version: 2,
  assignee: { userId: player.id, isMember: true },
  content: blank('Sketch'),
  myAccess: 'edit',
  createdAt: '2026-12-21T10:00:00.000Z',
  updatedAt: '2026-12-21T11:00:00.000Z',
  ...change,
});

/** game's CharacterService as the gateway sees it: canned answers and the calls it got. */
class FakeCharacterClient extends CharacterClient {
  readonly calls: { call: string; actor: Actor; args: unknown[] }[] = [];
  error: Error | null = null;
  summaries: GameSheetSummary[] = [];

  private record<T>(call: string, actor: Actor, args: unknown[], result: T): Promise<T> {
    this.calls.push({ call, actor, args });
    return this.error ? Promise.reject(this.error) : Promise.resolve(result);
  }

  createSheet(actor: Actor, campaignId: string, content: SheetContent) {
    return this.record('createSheet', actor, [campaignId, content], sheet({ content, version: 1 }));
  }
  listSheets(actor: Actor, campaignId: string) {
    return this.record('listSheets', actor, [campaignId], this.summaries);
  }
  getSheet(actor: Actor, sheetId: string) {
    return this.record('getSheet', actor, [sheetId], sheet());
  }
  updateSheet(actor: Actor, sheetId: string, version: number, content: SheetContent) {
    return this.record('updateSheet', actor, [sheetId, version, content], sheet({ content }));
  }
  setPowerReserve(actor: Actor, sheetId: string, level: number, reason: string) {
    const content = { ...blank('Sketch'), powerReserve: level };
    return this.record('setPowerReserve', actor, [sheetId, level, reason], sheet({ content }));
  }
  assignSheet(actor: Actor, sheetId: string, userId: string | null) {
    const assignee = userId ? { userId, isMember: true } : null;
    return this.record('assignSheet', actor, [sheetId, userId], sheet({ assignee }));
  }
  setSheetStatus(actor: Actor, sheetId: string, value: SheetStatus) {
    return this.record('setSheetStatus', actor, [sheetId, value], sheet({ status: value }));
  }
  deleteSheet(actor: Actor, sheetId: string) {
    return this.record('deleteSheet', actor, [sheetId], undefined);
  }
}

describe('gateway sheets REST', () => {
  const identity = new FakeIdentityClient();
  const characters = new FakeCharacterClient();
  let app: INestApplication;
  const server = () => app.getHttpServer() as App;
  const as = (who: MeResponse) => `meridian_session=token-${who.id}`;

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
      appModule: (e) => AppModule.forRoot(e),
      configure: configureHttp,
      override: (m) =>
        m
          .overrideProvider(IdentityClient)
          .useValue(identity)
          .overrideProvider(CharacterClient)
          .useValue(characters),
    });
    await app.init();
    const expiresAt = new Date(Date.now() + 24 * 60 * 60 * 1000);
    for (const who of [gm, player])
      identity.sessions.set(`token-${who.id}`, { user: who, expiresAt });
  });

  beforeEach(() => {
    characters.error = null;
    characters.calls.length = 0;
    identity.actorCalls.length = 0;
  });

  afterAll(async () => {
    await app.close();
  });

  it('character-sheets › GM lists every sheet (names from identity, "Unknown user" without a profile, never emails)', async () => {
    characters.summaries = [
      {
        id: SHEET_ID,
        heroName: 'Sketch',
        status: 'active',
        brawler: 1,
        stuntman: 4,
        tactician: 2,
        symbol: -1,
        powerReserve: 2,
        assignee: { userId: player.id, isMember: true },
        myAccess: 'manage',
      },
      {
        id: '0193f4a0-0000-7000-8000-0000000000f2',
        heroName: 'Gone',
        status: 'archived',
        brawler: 0,
        stuntman: 0,
        tactician: 0,
        symbol: 0,
        powerReserve: 0,
        assignee: { userId: goneId, isMember: false },
        myAccess: 'manage',
      },
      {
        id: '0193f4a0-0000-7000-8000-0000000000f3',
        heroName: 'Draft',
        status: 'active',
        brawler: 0,
        stuntman: 0,
        tactician: 0,
        symbol: 0,
        powerReserve: 0,
        assignee: null,
        myAccess: 'manage',
      },
    ];

    const res = await request(server())
      .get(`/api/campaigns/${CAMPAIGN_ID}/sheets`)
      .set('Cookie', as(gm))
      .expect(200);

    const { sheets } = SheetListResponseSchema.parse(res.body);
    expect(sheets[0]).toMatchObject({
      brawler: 1,
      stuntman: 4,
      tactician: 2,
      symbol: -1,
      powerReserve: 2,
    });
    expect(sheets.map((s) => s.assignee)).toEqual([
      { userId: player.id, displayName: 'Чемпіон', avatarUrl: player.avatarUrl, isMember: true },
      { userId: goneId, displayName: 'Unknown user', isMember: false },
      null,
    ]);
    expect(characters.calls[0]).toMatchObject({ call: 'listSheets', args: [CAMPAIGN_ID] });
    expect(characters.calls[0]?.actor.userId).toBe(gm.id);
    expect(JSON.stringify(res.body)).not.toContain('@example.com');
  });

  it('skips identity when no sheet has an assignee', async () => {
    characters.summaries = [];
    await request(server())
      .get(`/api/campaigns/${CAMPAIGN_ID}/sheets`)
      .set('Cookie', as(player))
      .expect(200);
    expect(identity.actorCalls.filter((c) => c.call === 'getUserProfiles')).toEqual([]);
  });

  it('character-sheets › Player creates their own sheet (blank fields filled in)', async () => {
    const res = await request(server())
      .post(`/api/campaigns/${CAMPAIGN_ID}/sheets`)
      .set('Cookie', as(player))
      .set('Origin', ORIGIN)
      .send({ heroName: '  Sketch ', signatureMoves: [' Ink ', ''] })
      .expect(201);

    expect(characters.calls[0]?.args).toEqual([
      CAMPAIGN_ID,
      { ...blank('Sketch'), signatureMoves: ['Ink'] },
    ]);
    expect(SheetDetailSchema.parse(res.body)).toMatchObject({ version: 1, myAccess: 'edit' });
  });

  it('character-sheets › Sheet content is checked (field paths, before game is called)', async () => {
    const res = await request(server())
      .post(`/api/campaigns/${CAMPAIGN_ID}/sheets`)
      .set('Cookie', as(gm))
      .set('Origin', ORIGIN)
      .send({ heroName: ' ', brawler: 7, signatureMoves: ['ok', 'я'.repeat(301)] })
      .expect(400);

    const problem = ProblemSchema.parse(res.body);
    expect(problem.code).toBe('VALIDATION_FAILED');
    expect(problem.errors?.map((e) => e.path).sort()).toEqual([
      'brawler',
      'heroName',
      'signatureMoves.1',
    ]);
    expect(characters.calls).toEqual([]);
  });

  it('gets a sheet with its assignee', async () => {
    const res = await request(server())
      .get(`/api/sheets/${SHEET_ID}`)
      .set('Cookie', as(player))
      .expect(200);
    expect(SheetDetailSchema.parse(res.body).assignee?.displayName).toBe('Чемпіон');
  });

  it('saves the whole content with the version it was edited from', async () => {
    await request(server())
      .put(`/api/sheets/${SHEET_ID}`)
      .set('Cookie', as(player))
      .set('Origin', ORIGIN)
      .send({ version: 2, content: { heroName: 'Ink', stuntman: 4 } })
      .expect(200);
    expect(characters.calls[0]?.args).toEqual([SHEET_ID, 2, { ...blank('Ink'), stuntman: 4 }]);
  });

  it('sets the power reserve, the assignee and the status, and deletes', async () => {
    const agent = () => request(server());
    const res = await agent()
      .put(`/api/sheets/${SHEET_ID}/power-reserve`)
      .set('Cookie', as(player))
      .set('Origin', ORIGIN)
      .send({ level: 3, reason: ' Бій з Чемпіоном ' })
      .expect(200);
    expect(SheetDetailSchema.parse(res.body).content.powerReserve).toBe(3);
    await agent()
      .put(`/api/sheets/${SHEET_ID}/assignee`)
      .set('Cookie', as(gm))
      .set('Origin', ORIGIN)
      .send({ userId: null })
      .expect(200);
    await agent()
      .put(`/api/sheets/${SHEET_ID}/status`)
      .set('Cookie', as(gm))
      .set('Origin', ORIGIN)
      .send({ status: 'archived' })
      .expect(200);
    await agent()
      .delete(`/api/sheets/${SHEET_ID}`)
      .set('Cookie', as(gm))
      .set('Origin', ORIGIN)
      .expect(204);

    expect(characters.calls.map((c) => [c.call, c.args])).toEqual([
      ['setPowerReserve', [SHEET_ID, 3, 'Бій з Чемпіоном']],
      ['assignSheet', [SHEET_ID, null]],
      ['setSheetStatus', [SHEET_ID, 'archived']],
      ['deleteSheet', [SHEET_ID]],
    ]);
  });

  it('character-sheets › Power reserve level is checked', async () => {
    await request(server())
      .put(`/api/sheets/${SHEET_ID}/power-reserve`)
      .set('Cookie', as(player))
      .set('Origin', ORIGIN)
      .send({ level: 6 })
      .expect(400);
    expect(characters.calls).toEqual([]);
  });

  it('character-sheets › Reason is optional', async () => {
    await request(server())
      .put(`/api/sheets/${SHEET_ID}/power-reserve`)
      .set('Cookie', as(player))
      .set('Origin', ORIGIN)
      .send({ level: 1 })
      .expect(200);
    expect(characters.calls[0]?.args).toEqual([SHEET_ID, 1, '']);
  });

  it('character-sheets › Reason length is checked', async () => {
    const res = await request(server())
      .put(`/api/sheets/${SHEET_ID}/power-reserve`)
      .set('Cookie', as(player))
      .set('Origin', ORIGIN)
      .send({ level: 1, reason: 'я'.repeat(301) })
      .expect(400);
    const problem = ProblemSchema.parse(res.body);
    expect(problem.code).toBe('VALIDATION_FAILED');
    expect(problem.errors?.map((e) => e.path)).toEqual(['reason']);
    expect(characters.calls).toEqual([]);
  });

  it.each([
    [status.NOT_FOUND, 'SHEET_NOT_FOUND', 404],
    [status.NOT_FOUND, 'CAMPAIGN_NOT_FOUND', 404],
    [status.PERMISSION_DENIED, 'CAMPAIGN_GM_REQUIRED', 403],
    [status.ALREADY_EXISTS, 'ACTIVE_SHEET_EXISTS', 409],
    [status.ABORTED, 'SHEET_VERSION_CONFLICT', 409],
    [status.FAILED_PRECONDITION, 'NOT_A_PLAYER', 422],
    [status.FAILED_PRECONDITION, 'SHEET_ARCHIVED', 422],
  ])('maps gRPC %i %s to HTTP %i', async (grpcStatus, code, http) => {
    characters.error = grpcError(grpcStatus, code);

    const res = await request(server())
      .put(`/api/sheets/${SHEET_ID}`)
      .set('Cookie', as(gm))
      .set('Origin', ORIGIN)
      .send({ version: 1, content: { heroName: 'X' } })
      .expect(http);

    expect(ProblemSchema.parse(res.body)).toMatchObject({ code });
  });

  it('character-sheets › Signed-out request is refused', async () => {
    for (const path of [`/api/campaigns/${CAMPAIGN_ID}/sheets`, `/api/sheets/${SHEET_ID}`]) {
      const res = await request(server()).get(path).expect(401);
      expect(ProblemSchema.parse(res.body)).toMatchObject({ code: 'NOT_AUTHENTICATED' });
    }
    expect(characters.calls).toEqual([]);
  });

  it('refuses a state change without the Origin header', async () => {
    await request(server())
      .put(`/api/sheets/${SHEET_ID}/power-reserve`)
      .set('Cookie', as(player))
      .send({ level: 1 })
      .expect(403);
    expect(characters.calls).toEqual([]);
  });

  it('refuses a sheet id that is not a UUID', async () => {
    await request(server()).get('/api/sheets/nope').set('Cookie', as(gm)).expect(400);
  });

  it('documents the routes and schemas in OpenAPI', async () => {
    const res = await request(server()).get('/api/docs-json').expect(200);
    const doc = res.body as {
      paths: Record<string, object>;
      components: { schemas: Record<string, { properties?: object }> };
    };

    expect(Object.keys(doc.paths)).toEqual(
      expect.arrayContaining([
        '/api/campaigns/{campaignId}/sheets',
        '/api/sheets/{sheetId}',
        '/api/sheets/{sheetId}/power-reserve',
        '/api/sheets/{sheetId}/assignee',
        '/api/sheets/{sheetId}/status',
      ]),
    );
    expect(doc.components.schemas.SetPowerReserveRequest?.properties).toHaveProperty('reason');
    // Schemas whose input and output differ (defaults) get an `_Output` twin.
    const schemas = Object.keys(doc.components.schemas).map((name) => name.replace(/_Output$/, ''));
    expect(schemas).toEqual(
      expect.arrayContaining([
        'SheetDetail',
        'SheetList',
        'UpdateSheetRequest',
        'SetPowerReserveRequest',
        'AssignSheetRequest',
        'SetSheetStatusRequest',
      ]),
    );
  });
});
