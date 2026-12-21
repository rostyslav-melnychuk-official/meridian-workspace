import { describe, expect, it } from 'vitest';
import { actors, useCaseKit, users } from './__testing__/use-case-kit.js';

describe('joining, removing and leaving', () => {
  it('campaigns › Invite preview shows the campaign', async () => {
    const kit = useCaseKit();
    const { id, code } = await kit.gmCampaignWithPlayer();

    const preview = await kit.getInvite.execute({ actor: actors.player2, code });

    expect(preview.campaign.id).toBe(id);
    expect(preview.campaign.name).toBe('NEW HEROES - MERIDIAN');
    expect(preview.gmUserId).toBe(users.gm);
    expect(preview.alreadyMember).toBe(false);
    await expect(kit.campaigns.membershipOf(id, users.player2)).resolves.toBeNull();
  });

  it('campaigns › Player joins a campaign', async () => {
    const kit = useCaseKit();
    const { id, code } = await kit.gmCampaignWithPlayer();

    await expect(kit.join.execute({ actor: actors.player2, code })).resolves.toBe(id);

    const listed = await kit.listMine.execute({ actor: actors.player2 });
    expect(listed.map((l) => [l.campaign.id, l.myMembership])).toEqual([[id, 'player']]);
    const seenByGm = await kit.get.execute({ actor: actors.gm, campaignId: id });
    expect(seenByGm.members.map((m) => m.userId)).toContain(users.player2);
  });

  it('campaigns › Joining twice changes nothing', async () => {
    const kit = useCaseKit();
    const { id, code } = await kit.gmCampaignWithPlayer();
    const before = await kit.campaigns.members(id);
    kit.clock.advance(60_000);

    await kit.join.execute({ actor: actors.gm, code });
    await kit.join.execute({ actor: actors.player1, code });

    await expect(kit.campaigns.members(id)).resolves.toEqual(before);
    const preview = await kit.getInvite.execute({ actor: actors.gm, code });
    expect(preview.alreadyMember).toBe(true);
  });

  it('campaigns › Unknown invite code', async () => {
    const kit = useCaseKit();
    await kit.gmCampaignWithPlayer();

    for (const run of [kit.getInvite, kit.join]) {
      await expect(run.execute({ actor: actors.player2, code: 'nope' })).rejects.toMatchObject({
        kind: 'not_found',
        code: 'INVITE_NOT_FOUND',
      });
    }
  });

  it('campaigns › GM removes a player', async () => {
    const kit = useCaseKit();
    const { id } = await kit.gmCampaignWithPlayer();

    await kit.remove.execute({ actor: actors.gm, campaignId: id, userId: users.player1 });

    await expect(kit.get.execute({ actor: actors.player1, campaignId: id })).rejects.toMatchObject({
      code: 'CAMPAIGN_NOT_FOUND',
    });
  });

  it('campaigns › Player leaves a campaign', async () => {
    const kit = useCaseKit();
    const { id } = await kit.gmCampaignWithPlayer();

    await kit.remove.execute({ actor: actors.player1, campaignId: id, userId: users.player1 });

    await expect(kit.listMine.execute({ actor: actors.player1 })).resolves.toEqual([]);
  });

  it('campaigns › GM cannot leave their campaign', async () => {
    const kit = useCaseKit();
    const { id } = await kit.gmCampaignWithPlayer();

    await expect(
      kit.remove.execute({ actor: actors.gm, campaignId: id, userId: users.gm }),
    ).rejects.toMatchObject({ kind: 'precondition', code: 'GM_CANNOT_LEAVE' });
    await expect(kit.campaigns.membershipOf(id, users.gm)).resolves.toBe('gm');
  });

  it('campaigns › Player cannot remove another player', async () => {
    const kit = useCaseKit();
    const { id, code } = await kit.gmCampaignWithPlayer();
    await kit.join.execute({ actor: actors.player2, code });

    await expect(
      kit.remove.execute({ actor: actors.player1, campaignId: id, userId: users.player2 }),
    ).rejects.toMatchObject({ kind: 'forbidden', code: 'CAMPAIGN_GM_REQUIRED' });
    await expect(kit.campaigns.membershipOf(id, users.player2)).resolves.toBe('player');
    await expect(kit.campaigns.membershipOf(id, users.player1)).resolves.toBe('player');
  });

  it('refuses removing a non-member with MEMBER_NOT_FOUND, and hides the campaign from outsiders', async () => {
    const kit = useCaseKit();
    const { id } = await kit.gmCampaignWithPlayer();

    await expect(
      kit.remove.execute({ actor: actors.gm, campaignId: id, userId: users.stranger }),
    ).rejects.toMatchObject({ kind: 'not_found', code: 'MEMBER_NOT_FOUND' });
    await expect(
      kit.remove.execute({ actor: actors.gm, campaignId: id, userId: 'not-a-uuid' }),
    ).rejects.toMatchObject({ code: 'MEMBER_NOT_FOUND' });
    await expect(
      kit.remove.execute({ actor: actors.stranger, campaignId: id, userId: users.player1 }),
    ).rejects.toMatchObject({ code: 'CAMPAIGN_NOT_FOUND' });
  });

  it('campaigns › Removed player rejoins', async () => {
    const kit = useCaseKit();
    const { id, code } = await kit.gmCampaignWithPlayer();
    await kit.remove.execute({ actor: actors.gm, campaignId: id, userId: users.player1 });

    await kit.join.execute({ actor: actors.player1, code });

    await expect(kit.campaigns.membershipOf(id, users.player1)).resolves.toBe('player');
  });

  it('campaigns › GM of one campaign plays in another', async () => {
    const kit = useCaseKit();
    const a = await kit.create.execute({ actor: actors.gm, name: 'A' });
    const b = await kit.create.execute({ actor: actors.admin, name: 'B' });

    await kit.join.execute({ actor: actors.gm, code: b.campaign.inviteCode });

    await expect(kit.campaigns.membershipOf(a.campaign.id, users.gm)).resolves.toBe('gm');
    await expect(kit.campaigns.membershipOf(b.campaign.id, users.gm)).resolves.toBe('player');
    await expect(
      kit.rename.execute({ actor: actors.gm, campaignId: b.campaign.id, name: 'Mine now' }),
    ).rejects.toMatchObject({ code: 'CAMPAIGN_GM_REQUIRED' });
  });
});
