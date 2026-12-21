import type { CampaignDetail, UserSummary } from '@meridian/api-schemas';
import { ALL_PERMISSIONS, isGrantable, isPermission } from '@meridian/permissions';
import { delay, http, HttpResponse } from 'msw';
import { aCampaignDetail, aMeResponse, aPingResponse, aUserSummary } from '../fixtures';
import { sheetHandlers } from './sheet-handlers';

/**
 * `pnpm dev:mock` starts signed in. Sign-out is remembered in this cookie, and the dev server's
 * `/api/auth/google` (vite.config.ts; MSW can't answer page navigations) clears it again.
 */
export const MOCK_SIGNED_OUT_COOKIE = 'meridian-mock-signed-out';

function isSignedOut(): boolean {
  return document.cookie.split('; ').some((c) => c.startsWith(`${MOCK_SIGNED_OUT_COOKIE}=`));
}

function problem(status: number, code: string) {
  return HttpResponse.json(
    { type: 'about:blank', title: code, status, code },
    { status, headers: { 'Content-Type': 'application/problem+json' } },
  );
}

/** `pnpm dev:mock` signs you in as the admin (every permission), so the Users screen shows. */
const me = aMeResponse({ permissions: [...ALL_PERMISSIONS] });

/** The users `dev:mock` lists; grants and revokes change them until the page reloads. */
const users: UserSummary[] = [
  aUserSummary({ ...me, lastSignedInAt: '2026-12-21T09:00:00.000Z' }),
  aUserSummary({ permissions: ['game.campaign.create', 'activity.history.read'] }),
  aUserSummary({
    id: '7a3e9c10-2d4b-4f6a-9b8c-1e2f3a4b5c6d',
    displayName: 'Rookie',
    email: 'rookie@example.com',
  }),
];

/**
 * `dev:mock` campaigns: one you run (GM, with an invite link) and one you play in, each with
 * sheets (`sheet-handlers.ts`). Create, rename, regenerate, remove and join change them until the
 * page reloads.
 */
const campaigns: CampaignDetail[] = [
  aCampaignDetail({
    members: [
      {
        userId: me.id,
        displayName: me.displayName,
        membership: 'gm',
        joinedAt: '2026-12-21T10:00:00.000Z',
      },
      ...aCampaignDetail().members.filter((m) => m.membership === 'player' && m.userId !== me.id),
    ],
  }),
  aCampaignDetail({
    id: '3b8e5d4c-1f6a-4c9d-8e3f-2a4b5c6d7e03',
    name: 'Meridian: Night Shift',
    myMembership: 'player',
    inviteCode: undefined,
    members: [
      {
        userId: '1f6c3b2a-9d4e-4a7b-8c1d-0e2f3a4b5c01',
        displayName: 'Ростислав',
        membership: 'gm',
        joinedAt: '2026-12-20T10:00:00.000Z',
      },
      {
        userId: me.id,
        displayName: me.displayName,
        membership: 'player',
        joinedAt: '2026-12-20T11:00:00.000Z',
      },
    ],
  }),
];

function detailOf(campaign: CampaignDetail): CampaignDetail {
  const { inviteCode, ...rest } = campaign;
  return campaign.myMembership === 'gm' && inviteCode ? campaign : rest;
}

function findCampaign(id: unknown) {
  return campaigns.find((c) => c.id === id);
}

function randomCode(): string {
  return crypto.randomUUID().replaceAll('-', '').slice(0, 22);
}

const campaignHandlers = [
  http.get('/api/campaigns', async () => {
    await delay(300);
    return HttpResponse.json({
      campaigns: campaigns
        .map((c) => ({
          id: c.id,
          name: c.name,
          myMembership: c.myMembership,
          memberCount: c.members.length,
        }))
        .sort((a, b) => a.name.localeCompare(b.name)),
    });
  }),
  http.post('/api/campaigns', async ({ request }) => {
    await delay(300);
    const { name } = (await request.json()) as { name: string };
    const created = aCampaignDetail({
      id: crypto.randomUUID(),
      name: name.trim(),
      members: [
        {
          userId: me.id,
          displayName: me.displayName,
          membership: 'gm',
          joinedAt: new Date().toISOString(),
        },
      ],
      inviteCode: randomCode(),
      createdAt: new Date().toISOString(),
    });
    campaigns.push(created);
    return HttpResponse.json(created, { status: 201 });
  }),
  http.get('/api/campaigns/:campaignId', async ({ params }) => {
    await delay(300);
    const campaign = findCampaign(params.campaignId);
    return campaign ? HttpResponse.json(detailOf(campaign)) : problem(404, 'CAMPAIGN_NOT_FOUND');
  }),
  http.patch('/api/campaigns/:campaignId', async ({ params, request }) => {
    await delay(300);
    const campaign = findCampaign(params.campaignId);
    if (!campaign) return problem(404, 'CAMPAIGN_NOT_FOUND');
    if (campaign.myMembership !== 'gm') return problem(403, 'CAMPAIGN_GM_REQUIRED');
    campaign.name = ((await request.json()) as { name: string }).name.trim();
    return HttpResponse.json(detailOf(campaign));
  }),
  http.post('/api/campaigns/:campaignId/invite-code', async ({ params }) => {
    await delay(300);
    const campaign = findCampaign(params.campaignId);
    if (!campaign) return problem(404, 'CAMPAIGN_NOT_FOUND');
    if (campaign.myMembership !== 'gm') return problem(403, 'CAMPAIGN_GM_REQUIRED');
    campaign.inviteCode = randomCode();
    return HttpResponse.json({ inviteCode: campaign.inviteCode });
  }),
  http.delete('/api/campaigns/:campaignId/members/:userId', async ({ params }) => {
    await delay(300);
    const campaign = findCampaign(params.campaignId);
    if (!campaign) return problem(404, 'CAMPAIGN_NOT_FOUND');
    const member = campaign.members.find((m) => m.userId === params.userId);
    if (!member) return problem(404, 'MEMBER_NOT_FOUND');
    if (member.membership === 'gm') return problem(422, 'GM_CANNOT_LEAVE');
    campaign.members = campaign.members.filter((m) => m !== member);
    if (member.userId === me.id) campaigns.splice(campaigns.indexOf(campaign), 1);
    return new HttpResponse(null, { status: 204 });
  }),
  http.post('/api/invites/preview', async ({ request }) => {
    await delay(300);
    const { code } = (await request.json()) as { code: string };
    const campaign = campaigns.find((c) => c.inviteCode === code);
    if (!campaign) return problem(404, 'INVITE_NOT_FOUND');
    return HttpResponse.json({
      campaignId: campaign.id,
      campaignName: campaign.name,
      gmDisplayName: campaign.members[0]?.displayName ?? 'Unknown user',
      alreadyMember: campaign.members.some((m) => m.userId === me.id),
    });
  }),
  http.post('/api/invites/join', async ({ request }) => {
    await delay(300);
    const { code } = (await request.json()) as { code: string };
    const campaign = campaigns.find((c) => c.inviteCode === code);
    if (!campaign) return problem(404, 'INVITE_NOT_FOUND');
    return HttpResponse.json({ campaignId: campaign.id });
  }),
];

/** The gateway as `pnpm dev:mock` sees it (frontend-testing): one handler per endpoint. */
export const handlers = [
  http.get('/api/ping', async () => {
    await delay(300);
    return HttpResponse.json(aPingResponse({ respondedAt: new Date().toISOString() }));
  }),
  http.get('/api/me', async () => {
    await delay(200);
    if (isSignedOut()) return problem(401, 'NOT_AUTHENTICATED');
    return HttpResponse.json(me);
  }),
  http.get('/api/users', async () => {
    await delay(300);
    return HttpResponse.json({ users });
  }),
  ...(['put', 'delete'] as const).map((method) =>
    http[method]('/api/users/:userId/permissions/:permission', async ({ params }) => {
      await delay(250);
      const permission = String(params.permission);
      const user = users.find((u) => u.id === params.userId);
      if (!isPermission(permission)) return problem(400, 'UNKNOWN_PERMISSION');
      if (!isGrantable(permission)) return problem(400, 'PERMISSION_NOT_GRANTABLE');
      if (!user) return problem(404, 'USER_NOT_FOUND');
      const held = new Set(user.permissions);
      if (method === 'put') held.add(permission);
      else held.delete(permission);
      user.permissions = ALL_PERMISSIONS.filter((p) => held.has(p));
      return new HttpResponse(null, { status: 204 });
    }),
  ),
  ...campaignHandlers,
  ...sheetHandlers(me, campaigns),
  http.post('/api/auth/logout', async () => {
    await delay(200);
    document.cookie = `${MOCK_SIGNED_OUT_COOKIE}=1; Path=/; SameSite=Lax`;
    return new HttpResponse(null, { status: 204 });
  }),
];
