import { CampaignsFacade } from '../../../../campaigns/campaigns.facade.js';

/** Campaign membership for characters tests: set who is GM or player of which campaign. */
export class InMemoryCampaignsFacade extends CampaignsFacade {
  private readonly roles = new Map<string, Map<string, 'gm' | 'player'>>();

  /** Makes `userId` the GM or a player of `campaignId`. */
  set(campaignId: string, userId: string, role: 'gm' | 'player'): this {
    const members = this.roles.get(campaignId) ?? new Map<string, 'gm' | 'player'>();
    members.set(userId, role);
    this.roles.set(campaignId, members);
    return this;
  }

  /** Removes `userId` from `campaignId` (a removed or departed player). */
  remove(campaignId: string, userId: string): this {
    this.roles.get(campaignId)?.delete(userId);
    return this;
  }

  membershipOf(campaignId: string, userId: string): Promise<'gm' | 'player' | null> {
    return Promise.resolve(this.roles.get(campaignId)?.get(userId) ?? null);
  }

  playerIds(campaignId: string): Promise<ReadonlySet<string>> {
    const members = [...(this.roles.get(campaignId) ?? new Map<string, string>()).entries()];
    return Promise.resolve(new Set(members.filter(([, r]) => r === 'player').map(([id]) => id)));
  }
}
