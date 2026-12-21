import type { Actor } from '@meridian/service-kit';
import { Injectable } from '@nestjs/common';
import { CampaignsFacade } from '../../../campaigns/campaigns.facade.js';
import { SheetRepository } from '../ports/sheet.repository.js';
import { loadSheet, viewOf, type SheetView } from './sheet-view.js';

/** One sheet, for the GM of its campaign or its assigned player. */
@Injectable()
export class GetSheetUseCase {
  constructor(
    private readonly sheets: SheetRepository,
    private readonly campaigns: CampaignsFacade,
  ) {}

  async execute({ actor, sheetId }: { actor: Actor; sheetId: string }): Promise<SheetView> {
    const { sheet, role } = await loadSheet(this.sheets, this.campaigns, sheetId, actor.userId);
    return viewOf(this.campaigns, sheet, actor.userId, role);
  }
}
