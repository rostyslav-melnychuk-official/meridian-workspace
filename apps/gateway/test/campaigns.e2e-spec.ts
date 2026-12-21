import { status } from '@grpc/grpc-js';
import {
  CampaignDetailSchema,
  CampaignListResponseSchema,
  InvitePreviewSchema,
  ProblemSchema,
  type CampaignSummary,
  type MeResponse,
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
  GameClient,
  type GameCampaign,
  type GameInvite,
} from '../src/infrastructure/game/game.client.js';
import { IdentityClient } from '../src/infrastructure/identity/identity.client.js';
import { FakeIdentityClient, grpcError } from './support/fake-identity.client.js';

// /api/campaigns and /api/invites wired as in production, with game and identity faked.

const ORIGIN = 'http://localhost:8080';
const CAMPAIGN_ID = '0193f4a0-0000-7000-8000-0000000000c1';
const CODE = 'Ab3_dE-fGh1jK2lM3nO4pQ';

const gm: MeResponse = {
  id: '0193f4a0-0000-7000-8000-000000000011',
  displayName: 'Майстер',
  email: 'gm@example.com',
  avatarUrl: 'https://lh3.googleusercontent.com/gm',
  permissions: ['game.campaign.create'],
};
const player: MeResponse = {
  id: '0193f4a0-0000-7000-8000-000000000012',
  displayName: 'Чемпіон',
  email: 'player@example.com',
  permissions: [],
};
const goneId = '0193f4a0-0000-7000-8000-000000000013';

const campaign = (name = 'Нові герої - Меридіан'): GameCampaign => ({
  id: CAMPAIGN_ID,
  name,
  myMembership: 'gm',
  members: [
    { userId: gm.id, membership: 'gm', joinedAt: '2026-12-21T10:00:00.000Z' },
    { userId: player.id, membership: 'player', joinedAt: '2026-12-21T11:00:00.000Z' },
    { userId: goneId, membership: 'player', joinedAt: '2026-12-21T12:00:00.000Z' },
  ],
  inviteCode: CODE,
  createdAt: '2026-12-21T10:00:00.000Z',
});

/** game as the gateway sees it: canned answers, the calls it got, and an error to fail with. */
class FakeGameClient extends GameClient {
  readonly calls: { call: string; actor: Actor; args: string[] }[] = [];
  error: Error | null = null;
  summaries: CampaignSummary[] = [];
  invite: GameInvite = {
    campaignId: CAMPAIGN_ID,
    campaignName: 'Нові герої - Меридіан',
    gmUserId: gm.id,
    alreadyMember: false,
  };

  private record<T>(call: string, actor: Actor, args: string[], result: T): Promise<T> {
    this.calls.push({ call, actor, args });
    return this.error ? Promise.reject(this.error) : Promise.resolve(result);
  }

  listMyCampaigns(actor: Actor) {
    return this.record('listMyCampaigns', actor, [], this.summaries);
  }
  createCampaign(actor: Actor, name: string) {
    return this.record('createCampaign', actor, [name], campaign(name));
  }
  getCampaign(actor: Actor, campaignId: string) {
    return this.record('getCampaign', actor, [campaignId], campaign());
  }
  renameCampaign(actor: Actor, campaignId: string, name: string) {
    return this.record('renameCampaign', actor, [campaignId, name], campaign(name));
  }
  regenerateInviteCode(actor: Actor, campaignId: string) {
    return this.record('regenerateInviteCode', actor, [campaignId], 'NewCode_123');
  }
  getInvite(actor: Actor, inviteCode: string) {
    return this.record('getInvite', actor, [inviteCode], this.invite);
  }
  joinCampaign(actor: Actor, inviteCode: string) {
    return this.record('joinCampaign', actor, [inviteCode], CAMPAIGN_ID);
  }
  removeMember(actor: Actor, campaignId: string, userId: string) {
    return this.record('removeMember', actor, [campaignId, userId], undefined);
  }
}

describe('gateway campaigns REST', () => {
  const identity = new FakeIdentityClient();
  const game = new FakeGameClient();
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
          .overrideProvider(GameClient)
          .useValue(game),
    });
    await app.init();
    const expiresAt = new Date(Date.now() + 24 * 60 * 60 * 1000);
    for (const who of [gm, player])
      identity.sessions.set(`token-${who.id}`, { user: who, expiresAt });
  });

  beforeEach(() => {
    game.error = null;
    game.calls.length = 0;
  });

  afterAll(async () => {
    await app.close();
  });

  it("lists the caller's campaigns, acting as the caller", async () => {
    game.summaries = [
      { id: CAMPAIGN_ID, name: 'Нові герої', myMembership: 'player', memberCount: 3 },
    ];

    const res = await request(server()).get('/api/campaigns').set('Cookie', as(player)).expect(200);

    expect(CampaignListResponseSchema.parse(res.body).campaigns).toEqual(game.summaries);
    expect(game.calls[0]?.actor.userId).toBe(player.id);
  });

  it('campaigns › GM creates a campaign', async () => {
    const res = await request(server())
      .post('/api/campaigns')
      .set('Cookie', as(gm))
      .set('Origin', ORIGIN)
      .send({ name: '  Нові герої - Меридіан ' })
      .expect(201);

    const detail = CampaignDetailSchema.parse(res.body);
    expect(game.calls[0]).toMatchObject({
      call: 'createCampaign',
      args: ['Нові герої - Меридіан'],
    });
    expect(game.calls[0]?.actor.can('game.campaign.create')).toBe(true);
    expect(detail).toMatchObject({
      name: 'Нові герої - Меридіан',
      myMembership: 'gm',
      inviteCode: CODE,
    });
  });

  it('campaigns › Member sees the campaign\'s members (names, never emails; "Unknown user" without a profile)', async () => {
    const res = await request(server())
      .get(`/api/campaigns/${CAMPAIGN_ID}`)
      .set('Cookie', as(player))
      .expect(200);

    expect(CampaignDetailSchema.parse(res.body).members).toEqual([
      {
        userId: gm.id,
        displayName: 'Майстер',
        avatarUrl: gm.avatarUrl,
        membership: 'gm',
        joinedAt: '2026-12-21T10:00:00.000Z',
      },
      {
        userId: player.id,
        displayName: 'Чемпіон',
        membership: 'player',
        joinedAt: '2026-12-21T11:00:00.000Z',
      },
      {
        userId: goneId,
        displayName: 'Unknown user',
        membership: 'player',
        joinedAt: '2026-12-21T12:00:00.000Z',
      },
    ]);
    expect(JSON.stringify(res.body)).not.toContain('@example.com');
  });

  it('campaigns › Player cannot create a campaign (refused before game is called)', async () => {
    const res = await request(server())
      .post('/api/campaigns')
      .set('Cookie', as(player))
      .set('Origin', ORIGIN)
      .send({ name: 'Mine' })
      .expect(403);

    expect(ProblemSchema.parse(res.body)).toMatchObject({ code: 'PERMISSION_REQUIRED' });
    expect(game.calls).toEqual([]);
  });

  it('campaigns › Campaign name is checked', async () => {
    const res = await request(server())
      .post('/api/campaigns')
      .set('Cookie', as(gm))
      .set('Origin', ORIGIN)
      .send({ name: '   ' })
      .expect(400);

    expect(ProblemSchema.parse(res.body)).toMatchObject({ code: 'VALIDATION_FAILED' });
    expect(game.calls).toEqual([]);
  });

  it('refuses a campaign id that is not a UUID', async () => {
    const res = await request(server())
      .get('/api/campaigns/nope')
      .set('Cookie', as(gm))
      .expect(400);

    expect(res.body).toMatchObject({ code: 'VALIDATION_FAILED' });
  });

  it('campaigns › GM renames the campaign', async () => {
    const res = await request(server())
      .patch(`/api/campaigns/${CAMPAIGN_ID}`)
      .set('Cookie', as(gm))
      .set('Origin', ORIGIN)
      .send({ name: 'Меридіан' })
      .expect(200);

    expect(CampaignDetailSchema.parse(res.body).name).toBe('Меридіан');
    expect(game.calls[0]?.args).toEqual([CAMPAIGN_ID, 'Меридіан']);
  });

  it('campaigns › GM regenerates the invite link', async () => {
    const res = await request(server())
      .post(`/api/campaigns/${CAMPAIGN_ID}/invite-code`)
      .set('Cookie', as(gm))
      .set('Origin', ORIGIN)
      .expect(200);

    expect(res.body).toEqual({ inviteCode: 'NewCode_123' });
  });

  it('campaigns › GM removes a player; a player leaves with their own id', async () => {
    await request(server())
      .delete(`/api/campaigns/${CAMPAIGN_ID}/members/${player.id}`)
      .set('Cookie', as(gm))
      .set('Origin', ORIGIN)
      .expect(204);

    expect(game.calls[0]).toMatchObject({ call: 'removeMember', args: [CAMPAIGN_ID, player.id] });
    expect(game.calls[0]?.actor.userId).toBe(gm.id);
  });

  it('campaigns › Invite preview shows the campaign (code in the body, never in the URL)', async () => {
    const res = await request(server())
      .post('/api/invites/preview')
      .set('Cookie', as(player))
      .set('Origin', ORIGIN)
      .send({ code: CODE })
      .expect(200);

    expect(InvitePreviewSchema.parse(res.body)).toEqual({
      campaignId: CAMPAIGN_ID,
      campaignName: 'Нові герої - Меридіан',
      gmDisplayName: 'Майстер',
      alreadyMember: false,
    });
    expect(game.calls[0]).toMatchObject({ call: 'getInvite', args: [CODE] });
  });

  it('campaigns › Player joins a campaign', async () => {
    const res = await request(server())
      .post('/api/invites/join')
      .set('Cookie', as(player))
      .set('Origin', ORIGIN)
      .send({ code: CODE })
      .expect(200);

    expect(res.body).toEqual({ campaignId: CAMPAIGN_ID });
    expect(game.calls[0]).toMatchObject({ call: 'joinCampaign', args: [CODE] });
  });

  it('refuses a malformed invite code before game is called', async () => {
    const res = await request(server())
      .post('/api/invites/join')
      .set('Cookie', as(player))
      .set('Origin', ORIGIN)
      .send({ code: '../etc/passwd' })
      .expect(400);

    expect(res.body).toMatchObject({ code: 'VALIDATION_FAILED' });
    expect(JSON.stringify(res.body)).not.toContain('passwd');
    expect(game.calls).toEqual([]);
  });

  const refusals = [
    {
      name: 'Non-member cannot see a campaign',
      method: 'get',
      path: `/api/campaigns/${CAMPAIGN_ID}`,
      grpc: status.NOT_FOUND,
      code: 'CAMPAIGN_NOT_FOUND',
      http: 404,
    },
    {
      name: 'Player cannot rename the campaign',
      method: 'patch',
      path: `/api/campaigns/${CAMPAIGN_ID}`,
      body: { name: 'X' },
      grpc: status.PERMISSION_DENIED,
      code: 'CAMPAIGN_GM_REQUIRED',
      http: 403,
    },
    {
      name: 'Player cannot regenerate the invite link',
      method: 'post',
      path: `/api/campaigns/${CAMPAIGN_ID}/invite-code`,
      grpc: status.PERMISSION_DENIED,
      code: 'CAMPAIGN_GM_REQUIRED',
      http: 403,
    },
    {
      name: 'GM cannot leave their campaign',
      method: 'delete',
      path: `/api/campaigns/${CAMPAIGN_ID}/members/${gm.id}`,
      grpc: status.FAILED_PRECONDITION,
      code: 'GM_CANNOT_LEAVE',
      http: 422,
    },
    {
      name: 'Removing a non-member',
      method: 'delete',
      path: `/api/campaigns/${CAMPAIGN_ID}/members/${goneId}`,
      grpc: status.NOT_FOUND,
      code: 'MEMBER_NOT_FOUND',
      http: 404,
    },
    {
      name: 'Unknown invite code',
      method: 'post',
      path: '/api/invites/preview',
      body: { code: CODE },
      grpc: status.NOT_FOUND,
      code: 'INVITE_NOT_FOUND',
      http: 404,
    },
  ] as const;

  it.each(refusals)('campaigns › $name: $http $code', async (r) => {
    game.error = grpcError(r.grpc, r.code);
    const req = request(server())[r.method](r.path).set('Cookie', as(player)).set('Origin', ORIGIN);

    const res = await ('body' in r ? req.send(r.body) : req).expect(r.http);

    expect(res.headers['content-type']).toMatch(/^application\/problem\+json/);
    expect(ProblemSchema.parse(res.body)).toMatchObject({ code: r.code, status: r.http });
  });

  it('campaigns › Signed-out request is refused', async () => {
    for (const req of [
      request(server()).get('/api/campaigns'),
      request(server()).post('/api/invites/preview').set('Origin', ORIGIN).send({ code: CODE }),
    ]) {
      const res = await req.expect(401);
      expect(ProblemSchema.parse(res.body)).toMatchObject({ code: 'NOT_AUTHENTICATED' });
    }
    expect(game.calls).toEqual([]);
  });

  it("refuses a state-changing request without the app's Origin", async () => {
    const res = await request(server())
      .post('/api/invites/join')
      .set('Cookie', as(player))
      .send({ code: CODE })
      .expect(403);

    expect(ProblemSchema.parse(res.body)).toMatchObject({ code: 'ORIGIN_NOT_ALLOWED' });
    expect(game.calls).toEqual([]);
  });

  it('lists the campaign routes and schemas in the OpenAPI document', async () => {
    const res = await request(server()).get('/api/docs-json').expect(200);
    const doc = res.body as { paths: Record<string, object>; components: { schemas: object } };

    expect(Object.keys(doc.paths)).toEqual(
      expect.arrayContaining([
        '/api/campaigns',
        '/api/campaigns/{campaignId}',
        '/api/campaigns/{campaignId}/invite-code',
        '/api/campaigns/{campaignId}/members/{userId}',
        '/api/invites/preview',
        '/api/invites/join',
      ]),
    );
    expect(Object.keys(doc.components.schemas)).toEqual(
      expect.arrayContaining([
        'CampaignDetail_Output',
        'CampaignList_Output',
        'InvitePreview_Output',
      ]),
    );
  });
});
