import {
  CampaignDetailSchema,
  InviteCodeResponseSchema,
  ProblemSchema,
} from '@meridian/api-schemas';
import { fromTheApp } from '../../fixtures/auth.js';
import { expect, me, revoke, test } from '../../fixtures/access.js';
import {
  createCampaign,
  getCampaign,
  join,
  joinWith,
  listCampaigns,
  previewInvite,
  previewOf,
  removeMember,
} from '../../fixtures/campaigns.js';

/** A session's permissions follow a change within the gateway's 30 s session cache. */
const WITHIN_THE_CACHE = { timeout: 35_000, intervals: [500, 1000, 2000] };

/** The problem+json body, with the HTTP status it came with (which it repeats). */
async function problemOf(res: { status(): number; json(): Promise<unknown> }) {
  const problem = ProblemSchema.parse(await res.json());
  expect(problem.status).toBe(res.status());
  return problem;
}

test.describe('campaigns', () => {
  test('access-control › Admin gets the campaign permission', async ({ admin }) => {
    expect((await me(admin)).permissions).toContain('game.campaign.create');
  });

  test('campaigns › Player cannot create a campaign', async ({ player, baseURL }) => {
    const res = await player.request.post('/api/campaigns', {
      headers: fromTheApp(baseURL),
      data: { name: 'Mine' },
    });

    expect(await problemOf(res)).toMatchObject({ status: 403, code: 'PERMISSION_REQUIRED' });
    expect(await listCampaigns(player.request)).toEqual([]);
  });

  test('campaigns › Non-member cannot see a campaign', async ({ gm, player, baseURL }) => {
    const campaign = await createCampaign(gm.request, baseURL);

    expect(await problemOf(await getCampaign(player.request, campaign.id))).toMatchObject({
      status: 404,
      code: 'CAMPAIGN_NOT_FOUND',
    });
  });

  test("campaigns › Admin cannot see other people's campaigns", async ({ gm, admin, baseURL }) => {
    const campaign = await createCampaign(gm.request, baseURL);

    expect(await problemOf(await getCampaign(admin, campaign.id))).toMatchObject({
      status: 404,
      code: 'CAMPAIGN_NOT_FOUND',
    });
    expect((await listCampaigns(admin)).map((c) => c.id)).not.toContain(campaign.id);
  });

  test('campaigns › GM regenerates the invite link', async ({ gm, player, baseURL }) => {
    const campaign = await createCampaign(gm.request, baseURL);
    const oldCode = campaign.inviteCode ?? '';

    const res = await gm.request.post(`/api/campaigns/${campaign.id}/invite-code`, {
      headers: fromTheApp(baseURL),
    });
    const { inviteCode } = InviteCodeResponseSchema.parse(await res.json());

    expect(inviteCode).not.toBe(oldCode);
    expect(await problemOf(await previewInvite(player.request, baseURL, oldCode))).toMatchObject({
      status: 404,
      code: 'INVITE_NOT_FOUND',
    });
    expect(await problemOf(await joinWith(player.request, baseURL, oldCode))).toMatchObject({
      status: 404,
      code: 'INVITE_NOT_FOUND',
    });
    expect(await join(player.request, baseURL, inviteCode)).toBe(campaign.id);
  });

  test('campaigns › GM removes a player', async ({ gm, player, baseURL }) => {
    const campaign = await createCampaign(gm.request, baseURL);
    await join(player.request, baseURL, campaign.inviteCode ?? '');

    expect((await removeMember(gm.request, baseURL, campaign.id, player.id)).status()).toBe(204);

    expect(await problemOf(await getCampaign(player.request, campaign.id))).toMatchObject({
      status: 404,
      code: 'CAMPAIGN_NOT_FOUND',
    });
    // campaigns › Removed player rejoins
    expect(await join(player.request, baseURL, campaign.inviteCode ?? '')).toBe(campaign.id);
  });

  test('campaigns › GM cannot leave their campaign', async ({ gm, baseURL }) => {
    const campaign = await createCampaign(gm.request, baseURL);

    expect(
      await problemOf(await removeMember(gm.request, baseURL, campaign.id, gm.id)),
    ).toMatchObject({ status: 422, code: 'GM_CANNOT_LEAVE' });
    const after = CampaignDetailSchema.parse(
      await (await getCampaign(gm.request, campaign.id)).json(),
    );
    expect(after.myMembership).toBe('gm');
  });

  test('campaigns › Joining twice changes nothing', async ({ gm, player, baseURL }) => {
    const campaign = await createCampaign(gm.request, baseURL);
    const code = campaign.inviteCode ?? '';

    expect((await previewOf(player.request, baseURL, code)).alreadyMember).toBe(false);
    await join(player.request, baseURL, code);
    await join(player.request, baseURL, code);
    // The GM joining their own campaign stays GM.
    expect(await join(gm.request, baseURL, code)).toBe(campaign.id);

    const detail = CampaignDetailSchema.parse(
      await (await getCampaign(gm.request, campaign.id)).json(),
    );
    expect(detail.members.map((m) => [m.userId, m.membership])).toEqual([
      [gm.id, 'gm'],
      [player.id, 'player'],
    ]);
    expect((await previewOf(player.request, baseURL, code)).alreadyMember).toBe(true);
  });

  test('campaigns › GM keeps their campaign after losing the permission', async ({
    gm,
    admin,
    baseURL,
  }) => {
    const campaign = await createCampaign(gm.request, baseURL);

    expect((await revoke(admin, baseURL, gm.id, 'game.campaign.create')).status()).toBe(204);
    await expect
      .poll(async () => (await me(gm.request)).permissions, WITHIN_THE_CACHE)
      .not.toContain('game.campaign.create');

    const res = await gm.request.patch(`/api/campaigns/${campaign.id}`, {
      headers: fromTheApp(baseURL),
      data: { name: 'Meridian: Season 2' },
    });
    expect(res.status()).toBe(200);
    expect(CampaignDetailSchema.parse(await res.json())).toMatchObject({
      name: 'Meridian: Season 2',
      myMembership: 'gm',
    });
    const created = await gm.request.post('/api/campaigns', {
      headers: fromTheApp(baseURL),
      data: { name: 'Another' },
    });
    expect(created.status()).toBe(403);
  });
});
