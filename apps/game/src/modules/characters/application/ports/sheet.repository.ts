import type { PowerReserveChange } from '../../domain/power-reserve-change.js';
import type { Sheet } from '../../domain/sheet.js';

/** Character sheets in storage (character-sheets spec). Ids are UUIDs. */
export abstract class SheetRepository {
  /**
   * Stores a new sheet. Throws `ActiveSheetExistsError` when it is active and its assignee already
   * has an active sheet in the campaign.
   */
  abstract create(sheet: Sheet): Promise<void>;

  abstract findById(id: string): Promise<Sheet | null>;

  /** Every sheet of the campaign, by hero name (then id). */
  abstract listByCampaign(campaignId: string): Promise<Sheet[]>;

  /**
   * Writes `sheet` over the stored one if that is still at `expectedVersion`. Throws
   * `SheetVersionConflictError` when the stored sheet has another version, `SheetNotFoundError`
   * when it is gone, and `ActiveSheetExistsError` when the change would give its assignee a second
   * active sheet in the campaign. Nothing changes when it throws.
   */
  abstract save(sheet: Sheet, expectedVersion: number): Promise<void>;

  /**
   * Like `save`, for a new power reserve level: writes the sheet and the record of the change
   * together, or neither. Nothing reads the records yet, so there is no method for it.
   */
  abstract savePowerReserve(
    sheet: Sheet,
    expectedVersion: number,
    change: PowerReserveChange,
  ): Promise<void>;

  /** Whether `userId` has an active sheet assigned to them in the campaign. */
  abstract hasActiveSheet(campaignId: string, userId: string): Promise<boolean>;

  /** Deletes a sheet and its power reserve records; deleting a missing one is fine. */
  abstract delete(id: string): Promise<void>;
}
