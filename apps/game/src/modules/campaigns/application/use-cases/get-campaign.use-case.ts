import type { Actor } from '@meridian/service-kit';
import { Injectable } from '@nestjs/common';
import { CampaignRepository } from '../ports/campaign.repository.js';
import { loadForMember, viewOf, type CampaignView } from './campaign-view.js';

/** One campaign with its members, for its members only. */
@Injectable()
export class GetCampaignUseCase {
  constructor(private readonly campaigns: CampaignRepository) {}

  async execute({
    actor,
    campaignId,
  }: {
    actor: Actor;
    campaignId: string;
  }): Promise<CampaignView> {
    const { campaign, membership } = await loadForMember(this.campaigns, campaignId, actor.userId);
    return viewOf(this.campaigns, campaign, membership);
  }
}
