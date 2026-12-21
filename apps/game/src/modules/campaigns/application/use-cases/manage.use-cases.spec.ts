import { Actor } from '@meridian/service-kit';
import { describe, expect, it } from 'vitest';
import { actors, useCaseKit, users } from './__testing__/use-case-kit.js';

describe('seeing and managing a campaign', () => {
  it("campaigns › Member sees the campaign's members", async () => {
    const kit = useCaseKit();
    const { id } = await kit.gmCampaignWithPlayer();

    const view = await kit.get.execute({ actor: actors.player1, campaignId: id });

    expect(view.campaign.name).toBe('NEW HEROES - MERIDIAN');
    expect(view.myMembership).toBe('player');
    expect(view.members.map((m) => [m.userId, m.membership])).toEqual([
      [users.gm, 'gm'],
      [users.player1, 'player'],
    ]);
  });

  it('campaigns › Non-member cannot see a campaign', async () => {
    const kit = useCaseKit();
    const { id } = await kit.gmCampaignWithPlayer();

    for (const campaignId of [id, '00000000-0000-7000-8000-999999999999', 'not-a-uuid']) {
      await expect(kit.get.execute({ actor: actors.stranger, campaignId })).rejects.toMatchObject({
        code: 'CAMPAIGN_NOT_FOUND',
      });
    }
  });

  it('campaigns › GM sees the invite link', async () => {
    const kit = useCaseKit();
    const { id, code } = await kit.gmCampaignWithPlayer();

    const view = await kit.get.execute({ actor: actors.gm, campaignId: id });

    expect(view.myMembership).toBe('gm');
    expect(view.campaign.inviteCode).toBe(code);
  });

  it('campaigns › Player does not see the invite link', async () => {
    // The use case returns the campaign; presentation leaves the code out for a player
    // (covered in the gRPC mapper test). Here: a player's view says they are a player.
    const kit = useCaseKit();
    const { id } = await kit.gmCampaignWithPlayer();

    const view = await kit.get.execute({ actor: actors.player1, campaignId: id });

    expect(view.myMembership).toBe('player');
  });

  it('campaigns › GM renames the campaign', async () => {
    const kit = useCaseKit();
    const { id } = await kit.gmCampaignWithPlayer();

    await kit.rename.execute({ actor: actors.gm, campaignId: id, name: 'Meridian: Season 2' });

    const seen = await kit.get.execute({ actor: actors.player1, campaignId: id });
    expect(seen.campaign.name).toBe('Meridian: Season 2');
  });

  it('campaigns › Player cannot rename the campaign', async () => {
    const kit = useCaseKit();
    const { id } = await kit.gmCampaignWithPlayer();

    await expect(
      kit.rename.execute({ actor: actors.player1, campaignId: id, name: 'Hijacked' }),
    ).rejects.toMatchObject({ kind: 'forbidden', code: 'CAMPAIGN_GM_REQUIRED' });
    await expect(
      kit.rename.execute({ actor: actors.stranger, campaignId: id, name: 'Hijacked' }),
    ).rejects.toMatchObject({ code: 'CAMPAIGN_NOT_FOUND' });
    expect((await kit.campaigns.findById(id))?.name).toBe('NEW HEROES - MERIDIAN');
  });

  it('campaigns › GM regenerates the invite link', async () => {
    const kit = useCaseKit();
    const { id, code } = await kit.gmCampaignWithPlayer();

    const fresh = await kit.regenerate.execute({ actor: actors.gm, campaignId: id });

    expect(fresh).not.toBe(code);
    await expect(kit.getInvite.execute({ actor: actors.player2, code })).rejects.toMatchObject({
      code: 'INVITE_NOT_FOUND',
    });
    await expect(kit.join.execute({ actor: actors.player2, code })).rejects.toMatchObject({
      kind: 'not_found',
      code: 'INVITE_NOT_FOUND',
    });
    await expect(kit.join.execute({ actor: actors.player2, code: fresh })).resolves.toBe(id);
  });

  it('campaigns › Player cannot regenerate the invite link', async () => {
    const kit = useCaseKit();
    const { id, code } = await kit.gmCampaignWithPlayer();

    await expect(
      kit.regenerate.execute({ actor: actors.player1, campaignId: id }),
    ).rejects.toMatchObject({ kind: 'forbidden', code: 'CAMPAIGN_GM_REQUIRED' });
    expect((await kit.campaigns.findById(id))?.inviteCode).toBe(code);
  });

  it('campaigns › GM keeps their campaign after losing the permission', async () => {
    const kit = useCaseKit();
    const { id } = await kit.gmCampaignWithPlayer();
    const formerGm = new Actor(users.gm); // game.campaign.create revoked

    await kit.rename.execute({ actor: formerGm, campaignId: id, name: 'Still mine' });
    await kit.remove.execute({ actor: formerGm, campaignId: id, userId: users.player1 });
    await expect(kit.create.execute({ actor: formerGm, name: 'Another' })).rejects.toMatchObject({
      code: 'PERMISSION_REQUIRED',
    });
    const view = await kit.get.execute({ actor: formerGm, campaignId: id });
    expect(view.myMembership).toBe('gm');
  });
});
