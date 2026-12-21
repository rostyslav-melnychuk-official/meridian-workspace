import type { Actor } from '@meridian/service-kit';
import { Injectable, Logger } from '@nestjs/common';
import { CampaignPolicy } from '../../domain/campaign-policy.js';
import { CampaignRepository } from '../ports/campaign.repository.js';
import { InviteCodeGenerator } from '../ports/invite-code.generator.js';
import { loadForMember } from './campaign-view.js';

/** The GM replaces the invite code; the old link stops working at once. */
@Injectable()
export class RegenerateInviteCodeUseCase {
  private readonly logger = new Logger(RegenerateInviteCodeUseCase.name);

  constructor(
    private readonly campaigns: CampaignRepository,
    private readonly inviteCodes: InviteCodeGenerator,
  ) {}

  async execute({ actor, campaignId }: { actor: Actor; campaignId: string }): Promise<string> {
    const { campaign, membership } = await loadForMember(this.campaigns, campaignId, actor.userId);
    CampaignPolicy.requireGm(membership);
    const changed = campaign.withInviteCode(this.inviteCodes.next());
    await this.campaigns.update(changed);
    // The code itself is never logged.
    this.logger.log({ campaignId, actorId: actor.userId }, 'invite code regenerated');
    return changed.inviteCode;
  }
}
