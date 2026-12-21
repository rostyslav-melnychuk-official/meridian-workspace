import { Clock, IdGenerator, type Actor } from '@meridian/service-kit';
import { Injectable, Logger } from '@nestjs/common';
import { CampaignsFacade } from '../../../campaigns/campaigns.facade.js';
import { ActiveSheetExistsError, SheetCampaignNotFoundError } from '../../domain/errors.js';
import { SheetContent, type SheetContentInput } from '../../domain/sheet-content.js';
import { SheetPolicy } from '../../domain/sheet-policy.js';
import { Sheet } from '../../domain/sheet.js';
import { SheetRepository } from '../ports/sheet.repository.js';
import { isUuid, type SheetView } from './sheet-view.js';

/** A member creates a sheet: the GM's is unassigned, a player's is assigned to them. */
@Injectable()
export class CreateSheetUseCase {
  private readonly logger = new Logger(CreateSheetUseCase.name);

  constructor(
    private readonly sheets: SheetRepository,
    private readonly campaigns: CampaignsFacade,
    private readonly ids: IdGenerator,
    private readonly clock: Clock,
  ) {}

  async execute(input: {
    actor: Actor;
    campaignId: string;
    content: SheetContentInput;
  }): Promise<SheetView> {
    const { actor, campaignId } = input;
    if (!isUuid(campaignId)) throw new SheetCampaignNotFoundError();
    const role = await this.campaigns.membershipOf(campaignId, actor.userId);
    const assigneeId = SheetPolicy.assigneeOfNewSheet(actor.userId, role);
    const content = SheetContent.of(input.content);
    if (assigneeId !== null && (await this.sheets.hasActiveSheet(campaignId, assigneeId))) {
      throw new ActiveSheetExistsError();
    }
    const sheet = Sheet.create({
      id: this.ids.next(),
      campaignId,
      assigneeId,
      content,
      createdBy: actor.userId,
      now: this.clock.now(),
    });
    await this.sheets.create(sheet);
    this.logger.log({ sheetId: sheet.id, campaignId, actorId: actor.userId }, 'sheet created');
    return {
      sheet,
      access: SheetPolicy.requireSee(actor.userId, role, sheet),
      assigneeIsMember: true,
    };
  }
}
