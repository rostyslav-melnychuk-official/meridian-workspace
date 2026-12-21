import { Clock, type Actor } from '@meridian/service-kit';
import { Injectable, Logger } from '@nestjs/common';
import { InviteNotFoundError } from '../../domain/errors.js';
import { CampaignRepository } from '../ports/campaign.repository.js';

/** Joins the campaign of a working invite code as a player; a member stays as they are. */
@Injectable()
export class JoinCampaignUseCase {
  private readonly logger = new Logger(JoinCampaignUseCase.name);

  constructor(
    private readonly campaigns: CampaignRepository,
    private readonly clock: Clock,
  ) {}

  async execute({ actor, code }: { actor: Actor; code: string }): Promise<string> {
    const campaign = await this.campaigns.findByInviteCode(code);
    if (!campaign) throw new InviteNotFoundError();
    await this.campaigns.addPlayerIfAbsent(campaign.id, actor.userId, this.clock.now());
    this.logger.log({ campaignId: campaign.id, actorId: actor.userId }, 'joined campaign');
    return campaign.id;
  }
}
