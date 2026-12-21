import { Clock, type Actor } from '@meridian/service-kit';
import { Injectable, Logger } from '@nestjs/common';
import { CampaignsFacade } from '../../../campaigns/campaigns.facade.js';
import { SheetPolicy } from '../../domain/sheet-policy.js';
import { SheetRepository } from '../ports/sheet.repository.js';
import { loadSheet, retryOnConflict, viewOf, type SheetView } from './sheet-view.js';

/** The GM or the assigned player sets an active sheet's power reserve; last write wins. */
@Injectable()
export class SetPowerReserveUseCase {
  private readonly logger = new Logger(SetPowerReserveUseCase.name);

  constructor(
    private readonly sheets: SheetRepository,
    private readonly campaigns: CampaignsFacade,
    private readonly clock: Clock,
  ) {}

  execute({
    actor,
    sheetId,
    level,
  }: {
    actor: Actor;
    sheetId: string;
    level: number;
  }): Promise<SheetView> {
    return retryOnConflict(async () => {
      const { sheet, role } = await loadSheet(this.sheets, this.campaigns, sheetId, actor.userId);
      SheetPolicy.requireEdit(actor.userId, role, sheet);
      const next = sheet.withPowerReserve(level, this.clock.now());
      await this.sheets.save(next, sheet.version);
      this.logger.log({ sheetId, actorId: actor.userId, level }, 'power reserve set');
      return viewOf(this.campaigns, next, actor.userId, role);
    });
  }
}
