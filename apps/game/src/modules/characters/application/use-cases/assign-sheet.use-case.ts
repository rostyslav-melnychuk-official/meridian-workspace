import { Clock, type Actor } from '@meridian/service-kit';
import { Injectable, Logger } from '@nestjs/common';
import { CampaignsFacade } from '../../../campaigns/campaigns.facade.js';
import { ActiveSheetExistsError, NotAPlayerError } from '../../domain/errors.js';
import { SheetPolicy } from '../../domain/sheet-policy.js';
import { SheetRepository } from '../ports/sheet.repository.js';
import { loadSheet, retryOnConflict, viewOf, type SheetView } from './sheet-view.js';

/** The GM assigns a sheet to a current player of its campaign, or unassigns it (null). */
@Injectable()
export class AssignSheetUseCase {
  private readonly logger = new Logger(AssignSheetUseCase.name);

  constructor(
    private readonly sheets: SheetRepository,
    private readonly campaigns: CampaignsFacade,
    private readonly clock: Clock,
  ) {}

  execute(input: { actor: Actor; sheetId: string; assigneeId: string | null }): Promise<SheetView> {
    const { actor, sheetId, assigneeId } = input;
    return retryOnConflict(async () => {
      const { sheet, role } = await loadSheet(this.sheets, this.campaigns, sheetId, actor.userId);
      SheetPolicy.requireManage(actor.userId, role, sheet);
      if (assigneeId !== null) {
        const players = await this.campaigns.playerIds(sheet.campaignId);
        if (!players.has(assigneeId)) throw new NotAPlayerError();
      }
      const next = sheet.assignedTo(assigneeId, this.clock.now());
      if (next === sheet) return viewOf(this.campaigns, sheet, actor.userId, role);
      if (
        next.isActive &&
        assigneeId !== null &&
        (await this.sheets.hasActiveSheet(sheet.campaignId, assigneeId))
      ) {
        throw new ActiveSheetExistsError();
      }
      await this.sheets.save(next, sheet.version);
      this.logger.log({ sheetId, actorId: actor.userId, assigneeId }, 'sheet assigned');
      return viewOf(this.campaigns, next, actor.userId, role);
    });
  }
}
