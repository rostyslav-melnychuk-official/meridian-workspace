import type { Actor } from '@meridian/service-kit';
import { Injectable, Logger } from '@nestjs/common';
import { CampaignsFacade } from '../../../campaigns/campaigns.facade.js';
import { SheetPolicy } from '../../domain/sheet-policy.js';
import { SheetRepository } from '../ports/sheet.repository.js';
import { loadSheet } from './sheet-view.js';

/** The GM deletes a sheet of their campaign for good. */
@Injectable()
export class DeleteSheetUseCase {
  private readonly logger = new Logger(DeleteSheetUseCase.name);

  constructor(
    private readonly sheets: SheetRepository,
    private readonly campaigns: CampaignsFacade,
  ) {}

  async execute({ actor, sheetId }: { actor: Actor; sheetId: string }): Promise<void> {
    const { sheet, role } = await loadSheet(this.sheets, this.campaigns, sheetId, actor.userId);
    SheetPolicy.requireManage(actor.userId, role, sheet);
    await this.sheets.delete(sheet.id);
    this.logger.log(
      { sheetId, campaignId: sheet.campaignId, actorId: actor.userId },
      'sheet deleted',
    );
  }
}
