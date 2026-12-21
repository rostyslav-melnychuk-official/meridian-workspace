import type { Actor } from '@meridian/service-kit';
import { Injectable, Logger } from '@nestjs/common';
import { CampaignPolicy } from '../../domain/campaign-policy.js';
import { CampaignNotFoundError } from '../../domain/errors.js';
import { isUuid } from '../../domain/ids.js';
import { CampaignRepository } from '../ports/campaign.repository.js';

/** The GM removes a player, or a player leaves. The GM never leaves. */
@Injectable()
export class RemoveMemberUseCase {
  private readonly logger = new Logger(RemoveMemberUseCase.name);

  constructor(private readonly campaigns: CampaignRepository) {}

  async execute(input: { actor: Actor; campaignId: string; userId: string }): Promise<void> {
    const { actor, campaignId, userId } = input;
    if (!isUuid(campaignId)) throw new CampaignNotFoundError();
    const membership = await this.campaigns.membershipOf(campaignId, actor.userId);
    const target = isUuid(userId)
      ? ((await this.campaigns.members(campaignId)).find((m) => m.userId === userId) ?? null)
      : null;
    CampaignPolicy.requireCanRemove({ userId: actor.userId, membership }, userId, target);
    await this.campaigns.removePlayer(campaignId, userId);
    this.logger.log(
      { campaignId, actorId: actor.userId, memberId: userId },
      userId === actor.userId ? 'left campaign' : 'player removed',
    );
  }
}
