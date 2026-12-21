import { Clock, type Actor } from '@meridian/service-kit';
import { Injectable, Logger } from '@nestjs/common';
import { CampaignsFacade } from '../../../campaigns/campaigns.facade.js';
import { ActiveSheetExistsError } from '../../domain/errors.js';
import { SheetPolicy } from '../../domain/sheet-policy.js';
import type { SheetStatus } from '../../domain/sheet.js';
import { SheetRepository } from '../ports/sheet.repository.js';
import { loadSheet, retryOnConflict, viewOf, type SheetView } from './sheet-view.js';

/** The GM archives a sheet, or restores it if its assignee has no other active sheet. */
@Injectable()
export class SetSheetStatusUseCase {
  private readonly logger = new Logger(SetSheetStatusUseCase.name);

  constructor(
    private readonly sheets: SheetRepository,
    private readonly campaigns: CampaignsFacade,
    private readonly clock: Clock,
  ) {}

  execute(input: { actor: Actor; sheetId: string; status: SheetStatus }): Promise<SheetView> {
    const { actor, sheetId, status } = input;
    return retryOnConflict(async () => {
      const { sheet, role } = await loadSheet(this.sheets, this.campaigns, sheetId, actor.userId);
      SheetPolicy.requireManage(actor.userId, role, sheet);
      const next = sheet.withStatus(status, this.clock.now());
      if (next === sheet) return viewOf(this.campaigns, sheet, actor.userId, role);
      if (
        next.isActive &&
        next.assigneeId !== null &&
        (await this.sheets.hasActiveSheet(sheet.campaignId, next.assigneeId))
      ) {
        throw new ActiveSheetExistsError();
      }
      await this.sheets.save(next, sheet.version);
      this.logger.log({ sheetId, actorId: actor.userId, status }, 'sheet status set');
      return viewOf(this.campaigns, next, actor.userId, role);
    });
  }
}
