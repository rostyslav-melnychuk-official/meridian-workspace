import { describe, expect, it } from 'vitest';
import { actors, useCaseKit, users } from './__testing__/use-case-kit.js';

describe('creating and listing campaigns', () => {
  it('campaigns › GM creates a campaign', async () => {
    const kit = useCaseKit();

    const view = await kit.create.execute({ actor: actors.gm, name: 'NEW HEROES - MERIDIAN' });

    expect(view.campaign.name).toBe('NEW HEROES - MERIDIAN');
    expect(view.myMembership).toBe('gm');
    expect(view.members.map((m) => [m.userId, m.membership])).toEqual([[users.gm, 'gm']]);
    expect(view.campaign.inviteCode).toBeTruthy();
    await expect(kit.campaigns.members(view.campaign.id)).resolves.toEqual(view.members);
  });

  it('campaigns › Player cannot create a campaign', async () => {
    const kit = useCaseKit();

    await expect(kit.create.execute({ actor: actors.player1, name: 'Mine' })).rejects.toMatchObject(
      { kind: 'forbidden', code: 'PERMISSION_REQUIRED' },
    );
    expect(kit.campaigns.campaigns.size).toBe(0);
  });

  it('refuses a bad name before storing anything', async () => {
    const kit = useCaseKit();

    await expect(kit.create.execute({ actor: actors.gm, name: '  ' })).rejects.toMatchObject({
      kind: 'invalid',
      code: 'VALIDATION_FAILED',
    });
    expect(kit.campaigns.campaigns.size).toBe(0);
  });

  it('campaigns › Member lists their campaigns', async () => {
    const kit = useCaseKit();
    const mine = await kit.create.execute({ actor: actors.gm, name: 'Тактики' });
    const theirs = await kit.create.execute({
      actor: actors.admin,
      name: 'Alpha',
    });
    await kit.create.execute({ actor: actors.admin, name: 'Not mine' });
    await kit.join.execute({ actor: actors.gm, code: theirs.campaign.inviteCode });
    await kit.join.execute({ actor: actors.player1, code: mine.campaign.inviteCode });

    const listed = await kit.listMine.execute({ actor: actors.gm });

    expect(listed.map((l) => [l.campaign.name, l.myMembership, l.memberCount])).toEqual([
      ['Alpha', 'player', 2],
      ['Тактики', 'gm', 2],
    ]);
  });

  it("campaigns › Admin cannot see other people's campaigns", async () => {
    const kit = useCaseKit();
    const { id } = await kit.gmCampaignWithPlayer();

    await expect(kit.listMine.execute({ actor: actors.admin })).resolves.toEqual([]);
    await expect(kit.get.execute({ actor: actors.admin, campaignId: id })).rejects.toMatchObject({
      kind: 'not_found',
      code: 'CAMPAIGN_NOT_FOUND',
    });
  });
});
