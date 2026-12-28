import { Clock, IdGenerator, type Actor } from '@meridian/service-kit';
import { Injectable, Logger } from '@nestjs/common';
import { CampaignsFacade } from '../../../campaigns/campaigns.facade.js';
import { SheetPolicy } from '../../domain/sheet-policy.js';
import { SheetRepository } from '../ports/sheet.repository.js';
import { loadSheet, retryOnConflict, viewOf, type SheetView } from './sheet-view.js';

/**
 * The GM or the assigned player sets an active sheet's power reserve, with an optional reason;
 * last write wins. The change is recorded with it. The level it already has changes nothing.
 */
@Injectable()
export class SetPowerReserveUseCase {
  private readonly logger = new Logger(SetPowerReserveUseCase.name);

  constructor(
    private readonly sheets: SheetRepository,
    private readonly campaigns: CampaignsFacade,
    private readonly ids: IdGenerator,
    private readonly clock: Clock,
  ) {}

  execute({
    actor,
    sheetId,
    level,
    reason,
  }: {
    actor: Actor;
    sheetId: string;
    level: number;
    reason: string;
  }): Promise<SheetView> {
    return retryOnConflict(async () => {
      const { sheet, role } = await loadSheet(this.sheets, this.campaigns, sheetId, actor.userId);
      SheetPolicy.requireEdit(actor.userId, role, sheet);
      // Built from the sheet just read, so a retry records the level it really replaces.
      const changed = sheet.changePowerReserve({
        level,
        reason,
        by: actor.userId,
        id: this.ids.next(),
        now: this.clock.now(),
      });
      if (!changed) return viewOf(this.campaigns, sheet, actor.userId, role);
      await this.sheets.savePowerReserve(changed.sheet, sheet.version, changed.change);
      // The reason is the player's own text: never logged.
      this.logger.log({ sheetId, actorId: actor.userId, level }, 'power reserve set');
      return viewOf(this.campaigns, changed.sheet, actor.userId, role);
    });
  }
}
