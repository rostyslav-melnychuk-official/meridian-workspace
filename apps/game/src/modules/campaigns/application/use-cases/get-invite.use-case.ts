import type { Actor } from '@meridian/service-kit';
import { Injectable } from '@nestjs/common';
import type { Campaign } from '../../domain/campaign.js';
import { InviteNotFoundError } from '../../domain/errors.js';
import { CampaignRepository } from '../ports/campaign.repository.js';

export interface InvitePreview {
  readonly campaign: Campaign;
  readonly gmUserId: string;
  readonly alreadyMember: boolean;
}

/** What an invite link leads to: anyone signed in with a working code may look. */
@Injectable()
export class GetInviteUseCase {
  constructor(private readonly campaigns: CampaignRepository) {}

  async execute({ actor, code }: { actor: Actor; code: string }): Promise<InvitePreview> {
    const campaign = await this.campaigns.findByInviteCode(code);
    if (!campaign) throw new InviteNotFoundError();
    const membership = await this.campaigns.membershipOf(campaign.id, actor.userId);
    return { campaign, gmUserId: campaign.createdBy, alreadyMember: membership !== null };
  }
}
