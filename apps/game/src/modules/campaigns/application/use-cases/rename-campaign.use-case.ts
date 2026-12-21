import type { Actor } from '@meridian/service-kit';
import { Injectable, Logger } from '@nestjs/common';
import { CampaignName } from '../../domain/campaign-name.js';
import { CampaignPolicy } from '../../domain/campaign-policy.js';
import { CampaignRepository } from '../ports/campaign.repository.js';
import { loadForMember, viewOf, type CampaignView } from './campaign-view.js';

/** The GM renames their campaign. */
@Injectable()
export class RenameCampaignUseCase {
  private readonly logger = new Logger(RenameCampaignUseCase.name);

  constructor(private readonly campaigns: CampaignRepository) {}

  async execute(input: { actor: Actor; campaignId: string; name: string }): Promise<CampaignView> {
    const { campaign, membership } = await loadForMember(
      this.campaigns,
      input.campaignId,
      input.actor.userId,
    );
    CampaignPolicy.requireGm(membership);
    const renamed = campaign.renamed(CampaignName.of(input.name));
    await this.campaigns.update(renamed);
    this.logger.log({ campaignId: campaign.id, actorId: input.actor.userId }, 'campaign renamed');
    return viewOf(this.campaigns, renamed, membership);
  }
}
