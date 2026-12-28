import {
  ActiveSheetExistsError,
  SheetNotFoundError,
  SheetVersionConflictError,
} from '../../../domain/errors.js';
import type { PowerReserveChange } from '../../../domain/power-reserve-change.js';
import type { Sheet } from '../../../domain/sheet.js';
import { SheetRepository } from '../sheet.repository.js';

/** SheetRepository in memory, for use-case tests; passes the same contract as Prisma. */
export class InMemorySheetRepository extends SheetRepository {
  readonly sheets = new Map<string, Sheet>();
  /** Power reserve records, oldest first. */
  changes: PowerReserveChange[] = [];

  async create(sheet: Sheet): Promise<void> {
    await Promise.resolve();
    this.requireOneActive(sheet);
    this.sheets.set(sheet.id, sheet);
  }

  findById(id: string): Promise<Sheet | null> {
    return Promise.resolve(this.sheets.get(id) ?? null);
  }

  listByCampaign(campaignId: string): Promise<Sheet[]> {
    return Promise.resolve(
      [...this.sheets.values()]
        .filter((s) => s.campaignId === campaignId)
        .sort(
          (a, b) =>
            a.content.heroName.localeCompare(b.content.heroName) || a.id.localeCompare(b.id),
        ),
    );
  }

  async save(sheet: Sheet, expectedVersion: number): Promise<void> {
    await Promise.resolve();
    const stored = this.sheets.get(sheet.id);
    if (!stored) throw new SheetNotFoundError();
    if (stored.version !== expectedVersion) throw new SheetVersionConflictError();
    this.requireOneActive(sheet);
    this.sheets.set(sheet.id, sheet);
  }

  async savePowerReserve(
    sheet: Sheet,
    expectedVersion: number,
    change: PowerReserveChange,
  ): Promise<void> {
    await this.save(sheet, expectedVersion);
    this.changes.push(change);
  }

  hasActiveSheet(campaignId: string, userId: string): Promise<boolean> {
    return Promise.resolve(
      [...this.sheets.values()].some(
        (s) => s.campaignId === campaignId && s.assigneeId === userId && s.isActive,
      ),
    );
  }

  delete(id: string): Promise<void> {
    this.sheets.delete(id);
    this.changes = this.changes.filter((c) => c.sheetId !== id);
    return Promise.resolve();
  }

  /** The partial unique index: one active sheet per (campaign, assignee). */
  private requireOneActive(sheet: Sheet): void {
    if (!sheet.isActive || sheet.assigneeId === null) return;
    const clash = [...this.sheets.values()].some(
      (s) =>
        s.id !== sheet.id &&
        s.campaignId === sheet.campaignId &&
        s.assigneeId === sheet.assigneeId &&
        s.isActive,
    );
    if (clash) throw new ActiveSheetExistsError();
  }
}
