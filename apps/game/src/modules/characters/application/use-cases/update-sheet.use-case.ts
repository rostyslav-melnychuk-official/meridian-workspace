import { Clock, type Actor } from '@meridian/service-kit';
import { Injectable, Logger } from '@nestjs/common';
import { CampaignsFacade } from '../../../campaigns/campaigns.facade.js';
import { SheetContent, type SheetContentInput } from '../../domain/sheet-content.js';
import { SheetPolicy } from '../../domain/sheet-policy.js';
import { SheetRepository } from '../ports/sheet.repository.js';
import { loadSheet, viewOf, type SheetView } from './sheet-view.js';

/** The GM or the assigned player replaces an active sheet's content, if nobody saved since. */
@Injectable()
export class UpdateSheetUseCase {
  private readonly logger = new Logger(UpdateSheetUseCase.name);

  constructor(
    private readonly sheets: SheetRepository,
    private readonly campaigns: CampaignsFacade,
    private readonly clock: Clock,
  ) {}

  async execute(input: {
    actor: Actor;
    sheetId: string;
    expectedVersion: number;
    content: SheetContentInput;
  }): Promise<SheetView> {
    const { actor, sheetId, expectedVersion } = input;
    const { sheet, role } = await loadSheet(this.sheets, this.campaigns, sheetId, actor.userId);
    SheetPolicy.requireEdit(actor.userId, role, sheet);
    const next = sheet.withContent(SheetContent.of(input.content), this.clock.now());
    // Conditional on the version the editor started from, not the one just read: a save made in
    // between is a conflict (character-sheets spec "Edits do not overwrite each other").
    await this.sheets.save(next, expectedVersion);
    this.logger.log({ sheetId, actorId: actor.userId, version: next.version }, 'sheet updated');
    return viewOf(this.campaigns, next, actor.userId, role);
  }
}
