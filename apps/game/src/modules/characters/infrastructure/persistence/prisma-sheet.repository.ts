import { TransactionHost } from '@nestjs-cls/transactional';
import type { TransactionalAdapterPrisma } from '@nestjs-cls/transactional-adapter-prisma';
import { Injectable } from '@nestjs/common';
import type { PrismaService } from '../../../../infrastructure/database/prisma.service.js';
import { SheetRepository } from '../../application/ports/sheet.repository.js';
import {
  ActiveSheetExistsError,
  SheetNotFoundError,
  SheetVersionConflictError,
} from '../../domain/errors.js';
import type { PowerReserveChange } from '../../domain/power-reserve-change.js';
import type { Sheet } from '../../domain/sheet.js';
import { SheetPersistenceMapper as M } from './sheet.persistence-mapper.js';

/** Character sheets in game's Postgres (character-sheets spec). */
@Injectable()
export class PrismaSheetRepository extends SheetRepository {
  constructor(private readonly txHost: TransactionHost<TransactionalAdapterPrisma<PrismaService>>) {
    super();
  }

  async create(sheet: Sheet): Promise<void> {
    try {
      await this.txHost.tx.sheet.create({ data: M.toNewRow(sheet) });
    } catch (err) {
      throw translate(err);
    }
  }

  async findById(id: string): Promise<Sheet | null> {
    const row = await this.txHost.tx.sheet.findUnique({ where: { id } });
    return row ? M.toDomain(row) : null;
  }

  async listByCampaign(campaignId: string): Promise<Sheet[]> {
    const rows = await this.txHost.tx.sheet.findMany({ where: { campaignId } });
    // Sorted here, not in SQL, so the order follows the same locale rules as the fake (Cyrillic
    // and Latin names together) whatever the database collation.
    return rows
      .map((row) => M.toDomain(row))
      .sort(
        (a, b) => a.content.heroName.localeCompare(b.content.heroName) || a.id.localeCompare(b.id),
      );
  }

  async save(sheet: Sheet, expectedVersion: number): Promise<void> {
    let count: number;
    try {
      // UPDATE … WHERE id = $1 AND version = $2: only the version the change was made from.
      ({ count } = await this.txHost.tx.sheet.updateMany({
        where: { id: sheet.id, version: expectedVersion },
        data: M.toChangedRow(sheet),
      }));
    } catch (err) {
      throw translate(err);
    }
    if (count === 1) return;
    const exists = await this.txHost.tx.sheet.count({ where: { id: sheet.id } });
    throw exists > 0 ? new SheetVersionConflictError() : new SheetNotFoundError();
  }

  async savePowerReserve(
    sheet: Sheet,
    expectedVersion: number,
    change: PowerReserveChange,
  ): Promise<void> {
    await this.txHost.withTransaction(async () => {
      await this.save(sheet, expectedVersion);
      await this.txHost.tx.powerReserveChange.create({ data: { ...change } });
    });
  }

  async hasActiveSheet(campaignId: string, userId: string): Promise<boolean> {
    const count = await this.txHost.tx.sheet.count({
      where: { campaignId, assigneeId: userId, status: 'active' },
    });
    return count > 0;
  }

  async delete(id: string): Promise<void> {
    await this.txHost.tx.sheet.deleteMany({ where: { id } });
  }
}

/** A unique violation (P2002) of `sheet_one_active_per_player` becomes the domain error. */
function translate(err: unknown): unknown {
  if (typeof err !== 'object' || err === null || !('code' in err) || err.code !== 'P2002') {
    return err;
  }
  const meta = 'meta' in err ? JSON.stringify(err.meta) : '';
  const message = err instanceof Error ? err.message : '';
  return /sheet_one_active_per_player|assignee_id|assigneeId/.test(meta + message)
    ? new ActiveSheetExistsError()
    : err;
}
