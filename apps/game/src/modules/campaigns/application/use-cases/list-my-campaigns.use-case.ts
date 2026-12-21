import type { Actor } from '@meridian/service-kit';
import { Injectable } from '@nestjs/common';
import { CampaignRepository, type CampaignListing } from '../ports/campaign.repository.js';

/** The campaigns the actor is a member of, by name. Needs no permission. */
@Injectable()
export class ListMyCampaignsUseCase {
  constructor(private readonly campaigns: CampaignRepository) {}

  execute({ actor }: { actor: Actor }): Promise<CampaignListing[]> {
    return this.campaigns.listForUser(actor.userId);
  }
}
