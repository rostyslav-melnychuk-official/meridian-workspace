import { describe, expect, it } from 'vitest';
import { actors, useCaseKit, users } from '../use-cases/__testing__/use-case-kit.js';
import { RepositoryCampaignsFacade } from './repository-campaigns.facade.js';

describe('CampaignsFacade', () => {
  it('tells the GM, a player, a removed player and an outsider apart', async () => {
    const kit = useCaseKit();
    const { id } = await kit.gmCampaignWithPlayer();
    const p2 = await kit.create.execute({ actor: actors.gm, name: 'Other' });
    await kit.join.execute({ actor: actors.player2, code: p2.campaign.inviteCode });
    const facade = new RepositoryCampaignsFacade(kit.campaigns);

    await expect(facade.membershipOf(id, users.gm)).resolves.toBe('gm');
    await expect(facade.membershipOf(id, users.player1)).resolves.toBe('player');
    await expect(facade.membershipOf(id, users.player2)).resolves.toBeNull();
    await expect(facade.playerIds(id)).resolves.toEqual(new Set([users.player1]));

    await kit.remove.execute({ actor: actors.gm, campaignId: id, userId: users.player1 });
    await expect(facade.membershipOf(id, users.player1)).resolves.toBeNull();
    await expect(facade.playerIds(id)).resolves.toEqual(new Set());
  });

  it('knows nothing about unknown campaigns or ids that are not UUIDs', async () => {
    const facade = new RepositoryCampaignsFacade(useCaseKit().campaigns);
    const unknown = '00000000-0000-7000-8000-00000000ffff';
    await expect(facade.membershipOf(unknown, users.gm)).resolves.toBeNull();
    await expect(facade.membershipOf('nope', users.gm)).resolves.toBeNull();
    await expect(facade.membershipOf(unknown, 'nope')).resolves.toBeNull();
    await expect(facade.playerIds('nope')).resolves.toEqual(new Set());
  });
});
