import type { Actor } from '@meridian/service-kit';
import { Injectable } from '@nestjs/common';
import { CampaignsFacade } from '../../../campaigns/campaigns.facade.js';
import { SheetCampaignNotFoundError } from '../../domain/errors.js';
import { SheetPolicy } from '../../domain/sheet-policy.js';
import { SheetRepository } from '../ports/sheet.repository.js';
import { isUuid, type SheetView } from './sheet-view.js';

/** The sheets of a campaign the actor sees: all for the GM, their own for a player. */
@Injectable()
export class ListSheetsUseCase {
  constructor(
    private readonly sheets: SheetRepository,
    private readonly campaigns: CampaignsFacade,
  ) {}

  async execute({ actor, campaignId }: { actor: Actor; campaignId: string }): Promise<SheetView[]> {
    if (!isUuid(campaignId)) throw new SheetCampaignNotFoundError();
    const role = SheetPolicy.requireMember(
      await this.campaigns.membershipOf(campaignId, actor.userId),
    );
    const players = await this.campaigns.playerIds(campaignId);
    const views: SheetView[] = [];
    for (const sheet of await this.sheets.listByCampaign(campaignId)) {
      const access = SheetPolicy.access(actor.userId, role, sheet);
      if (access === null) continue;
      const assigneeIsMember = sheet.assigneeId === null || players.has(sheet.assigneeId);
      views.push({ sheet, access, assigneeIsMember });
    }
    return views;
  }
}
