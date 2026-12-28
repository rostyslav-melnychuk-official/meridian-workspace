import { describe, expect, it } from 'vitest';
import {
  ActiveSheetExistsError,
  SheetNotFoundError,
  SheetVersionConflictError,
} from '../../../domain/errors.js';
import type { PowerReserveChange } from '../../../domain/power-reserve-change.js';
import { SheetContent } from '../../../domain/sheet-content.js';
import { Sheet } from '../../../domain/sheet.js';
import type { SheetRepository } from '../sheet.repository.js';

const now = new Date('2026-12-21T10:00:00.000Z');
const later = new Date('2026-12-21T11:00:00.000Z');
export const contractId = (n: number) =>
  `00000000-0000-7000-8000-${n.toString().padStart(12, '0')}`;
const id = contractId;

/** Campaigns the contract uses; a Prisma test must create them first (the sheet has a FK). */
export const CONTRACT_CAMPAIGNS = [id(1), id(2)];

function newSheet(n: number, opts: { campaign?: number; assignee?: number; name?: string } = {}) {
  return Sheet.create({
    id: id(100 + n),
    campaignId: id(opts.campaign ?? 1),
    assigneeId: opts.assignee === undefined ? null : id(opts.assignee),
    content: SheetContent.blank(opts.name ?? `Hero ${n.toString()}`),
    createdBy: id(900),
    now,
  });
}

/** `sheet` moved to `level`, with its record; `n` numbers the record's id. */
function levelChange(sheet: Sheet, level: number, n = 1, reason = '') {
  const changed = sheet.changePowerReserve({
    level,
    reason,
    by: id(500),
    id: id(700 + n),
    now: later,
  });
  if (!changed) throw new Error('the sheet already has this level');
  return changed;
}

export interface SheetRepositoryHarness {
  readonly repo: SheetRepository;
  /** A sheet's power reserve records by version: the port has no way to read them yet. */
  readonly changesOf: (sheetId: string) => Promise<PowerReserveChange[]>;
}

/**
 * Behaviour every SheetRepository has, run against the in-memory fake and the Prisma adapter
 * (backend-testing). `make` returns a harness over an empty store in which the campaigns of
 * `CONTRACT_CAMPAIGNS` exist.
 */
export function sheetRepositoryContract(make: () => Promise<SheetRepositoryHarness>): void {
  describe('SheetRepository contract', () => {
    it('stores a sheet and reads it back as written', async () => {
      const { repo } = await make();
      const sheet = Sheet.create({
        id: id(101),
        campaignId: id(1),
        assigneeId: id(500),
        content: SheetContent.of({
          heroName: 'Sketch',
          realName: 'Рен Оказакі',
          brawler: 1,
          stuntman: 4,
          tactician: 2,
          symbol: -1,
          powerReserve: 2,
          origin: '23 роки,\nяпоно-американське походження',
          abilities: '"Тіло виділяє чорнила – ними я малюю"',
          limitations: 'Не впевнений в собі',
          signatureMoves: ['"В мене є комікс/манга про це!"'],
          alliesAndEnemies: ['Краш: Mirko', 'Ворог: ?'],
        }),
        createdBy: id(900),
        now,
      });

      await repo.create(sheet);

      await expect(repo.findById(id(101))).resolves.toEqual(sheet);
    });

    it('finds nothing for an unknown id', async () => {
      const { repo } = await make();
      await expect(repo.findById(id(199))).resolves.toBeNull();
      await expect(repo.listByCampaign(id(1))).resolves.toEqual([]);
    });

    it("lists a campaign's sheets by hero name, and no other campaign's", async () => {
      const { repo } = await make();
      await repo.create(newSheet(1, { name: 'Чемпіон' }));
      await repo.create(newSheet(2, { name: 'Sketch' }));
      await repo.create(newSheet(3, { name: 'Anvil', campaign: 2 }));
      await repo.create(newSheet(4, { name: 'Anvil' }));

      const names = (await repo.listByCampaign(id(1))).map((s) => s.content.heroName);
      expect(names).toEqual(['Anvil', 'Sketch', 'Чемпіон']);
    });

    it('saves a change made from the stored version', async () => {
      const { repo } = await make();
      const sheet = newSheet(1);
      await repo.create(sheet);
      const next = sheet.withContent(SheetContent.blank('Ink'), later).assignedTo(id(500), later);

      await repo.save(next, sheet.version);

      await expect(repo.findById(sheet.id)).resolves.toEqual(next);
      expect(next.version).toBe(3);
    });

    it('character-sheets › Stale save is refused', async () => {
      const { repo } = await make();
      const v1 = newSheet(1);
      await repo.create(v1);
      const playerSave = v1.withContent(SheetContent.blank('Player edit'), later);
      await repo.save(playerSave, 1);

      const gmSave = v1.withContent(SheetContent.blank('GM edit'), later);
      await expect(repo.save(gmSave, 1)).rejects.toBeInstanceOf(SheetVersionConflictError);
      await expect(repo.findById(v1.id)).resolves.toEqual(playerSave);
    });

    it('refuses to save a sheet that is gone', async () => {
      const { repo } = await make();
      const sheet = newSheet(1);
      await expect(repo.save(sheet.withStatus('archived', later), 1)).rejects.toBeInstanceOf(
        SheetNotFoundError,
      );
    });

    it('stores a power reserve change with its record', async () => {
      const { repo, changesOf } = await make();
      const sheet = newSheet(1);
      await repo.create(sheet);
      const first = levelChange(sheet, 3, 1, 'Бій з Чемпіоном');
      await repo.savePowerReserve(first.sheet, sheet.version, first.change);
      const second = levelChange(first.sheet, 0, 2);
      await repo.savePowerReserve(second.sheet, first.sheet.version, second.change);

      await expect(repo.findById(sheet.id)).resolves.toEqual(second.sheet);
      await expect(changesOf(sheet.id)).resolves.toEqual([first.change, second.change]);
    });

    it('stores neither the level nor the record from a stale version', async () => {
      const { repo, changesOf } = await make();
      const sheet = newSheet(1);
      await repo.create(sheet);
      const saved = sheet.withContent(SheetContent.blank('Ink'), later);
      await repo.save(saved, sheet.version);

      const stale = levelChange(sheet, 3);
      await expect(
        repo.savePowerReserve(stale.sheet, sheet.version, stale.change),
      ).rejects.toBeInstanceOf(SheetVersionConflictError);

      await expect(repo.findById(sheet.id)).resolves.toEqual(saved);
      await expect(changesOf(sheet.id)).resolves.toEqual([]);
    });

    it('character-sheets › Records go with the sheet', async () => {
      const { repo, changesOf } = await make();
      const [gone, kept] = [newSheet(1), newSheet(2)];
      for (const [i, sheet] of [gone, kept].entries()) {
        await repo.create(sheet);
        const changed = levelChange(sheet, 1, i);
        await repo.savePowerReserve(changed.sheet, sheet.version, changed.change);
      }

      await repo.delete(gone.id);

      await expect(changesOf(gone.id)).resolves.toEqual([]);
      await expect(changesOf(kept.id)).resolves.toHaveLength(1);
    });

    it('keeps one active sheet per player per campaign', async () => {
      const { repo } = await make();
      await repo.create(newSheet(1, { assignee: 500 }));

      await expect(repo.create(newSheet(2, { assignee: 500 }))).rejects.toBeInstanceOf(
        ActiveSheetExistsError,
      );
      const unassigned = newSheet(3);
      await repo.create(unassigned);
      await expect(repo.save(unassigned.assignedTo(id(500), later), 1)).rejects.toBeInstanceOf(
        ActiveSheetExistsError,
      );
      await expect(repo.findById(unassigned.id)).resolves.toEqual(unassigned);

      // Archived sheets, unassigned sheets and other campaigns don't count.
      const archived = newSheet(4).withStatus('archived', later).assignedTo(id(500), later);
      await repo.create(archived);
      await repo.create(newSheet(5, { assignee: 500, campaign: 2 }));
      await repo.create(newSheet(6));
      await expect(repo.hasActiveSheet(id(1), id(500))).resolves.toBe(true);
      await expect(repo.hasActiveSheet(id(1), id(501))).resolves.toBe(false);
      await expect(
        repo.save(archived.withStatus('active', later), archived.version),
      ).rejects.toBeInstanceOf(ActiveSheetExistsError);
    });

    it('deletes a sheet, and deleting it again is fine', async () => {
      const { repo } = await make();
      const sheet = newSheet(1);
      await repo.create(sheet);

      await repo.delete(sheet.id);
      await repo.delete(sheet.id);

      await expect(repo.findById(sheet.id)).resolves.toBeNull();
    });
  });
}
