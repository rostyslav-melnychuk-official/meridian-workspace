import { Clock, IdGenerator, type Actor } from '@meridian/service-kit';
import { Injectable, Logger } from '@nestjs/common';
import { Campaign } from '../../domain/campaign.js';
import { CampaignName } from '../../domain/campaign-name.js';
import { CampaignRepository } from '../ports/campaign.repository.js';
import { InviteCodeGenerator } from '../ports/invite-code.generator.js';
import type { CampaignView } from './campaign-view.js';

/** A holder of game.campaign.create creates a campaign and becomes its GM. */
@Injectable()
export class CreateCampaignUseCase {
  private readonly logger = new Logger(CreateCampaignUseCase.name);

  constructor(
    private readonly campaigns: CampaignRepository,
    private readonly inviteCodes: InviteCodeGenerator,
    private readonly ids: IdGenerator,
    private readonly clock: Clock,
  ) {}

  async execute({ actor, name }: { actor: Actor; name: string }): Promise<CampaignView> {
    actor.require('game.campaign.create');
    const { campaign, gm } = Campaign.create({
      id: this.ids.next(),
      name: CampaignName.of(name),
      inviteCode: this.inviteCodes.next(),
      gmUserId: actor.userId,
      now: this.clock.now(),
    });
    await this.campaigns.create(campaign, gm);
    this.logger.log({ campaignId: campaign.id, actorId: actor.userId }, 'campaign created');
    return { campaign, myMembership: 'gm', members: [gm] };
  }
}
