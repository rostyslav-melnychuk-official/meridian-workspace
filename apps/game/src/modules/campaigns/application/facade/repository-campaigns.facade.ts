import { Injectable } from '@nestjs/common';
import { CampaignsFacade } from '../../campaigns.facade.js';
import { isUuid } from '../../domain/ids.js';
import type { Membership } from '../../domain/membership.js';
import { CampaignRepository } from '../ports/campaign.repository.js';

/** The campaigns facade over the module's own repository. */
@Injectable()
export class RepositoryCampaignsFacade extends CampaignsFacade {
  constructor(private readonly campaigns: CampaignRepository) {
    super();
  }

  async membershipOf(campaignId: string, userId: string): Promise<Membership | null> {
    // Ids that aren't UUIDs can't name a campaign or a user (and Postgres would refuse them).
    if (!isUuid(campaignId) || !isUuid(userId)) return null;
    return this.campaigns.membershipOf(campaignId, userId);
  }

  async playerIds(campaignId: string): Promise<ReadonlySet<string>> {
    if (!isUuid(campaignId)) return new Set();
    const members = await this.campaigns.members(campaignId);
    return new Set(members.filter((m) => m.membership === 'player').map((m) => m.userId));
  }
}
