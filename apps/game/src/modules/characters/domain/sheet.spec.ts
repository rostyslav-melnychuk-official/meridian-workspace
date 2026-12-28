import { describe, expect, it } from 'vitest';
import { InvalidSheetContentError } from './errors.js';
import { SheetContent } from './sheet-content.js';
import { Sheet } from './sheet.js';

const t0 = new Date('2026-12-21T10:00:00.000Z');
const t1 = new Date('2026-12-21T11:00:00.000Z');
const player = '00000000-0000-7000-8000-0000000000b1';

const sheet = () =>
  Sheet.create({
    id: 's1',
    campaignId: 'c1',
    assigneeId: null,
    content: SheetContent.blank('Sketch'),
    createdBy: 'gm',
    now: t0,
  });

const change = (level: number, reason = '') => ({ level, reason, by: player, id: 'r1', now: t1 });

/** A sheet at version 2 with this power reserve. */
const sheetAt = (level: number): Sheet => {
  const changed = sheet().changePowerReserve(change(level));
  if (!changed) throw new Error('choose a level other than 0');
  return changed.sheet;
};

describe('Sheet', () => {
  it('starts active at version 1', () => {
    expect(sheet()).toMatchObject({ status: 'active', version: 1, assigneeId: null });
  });

  it('adds one to the version on every change', () => {
    const changed = sheetAt(2)
      .withContent(SheetContent.blank('Ink'), t1)
      .assignedTo(player, t1)
      .withStatus('archived', t1);
    expect(changed.version).toBe(5);
    expect(changed.updatedAt).toEqual(t1);
    expect(changed.content.heroName).toBe('Ink');
    expect(changed.content.powerReserve).toBe(2);
  });

  it('keeps the version when nothing changes', () => {
    const s = sheet();
    expect(s.assignedTo(null, t1)).toBe(s);
    expect(s.withStatus('active', t1)).toBe(s);
  });

  it('changes the power reserve and describes the change', () => {
    const before = sheetAt(1);
    const changed = before.changePowerReserve(change(3, ' Бій з Чемпіоном '));
    expect(changed?.sheet.content.toJSON()).toEqual({
      ...before.content.toJSON(),
      powerReserve: 3,
    });
    expect(changed?.sheet.version).toBe(3);
    expect(changed?.change).toEqual({
      id: 'r1',
      sheetId: 's1',
      sheetVersion: 3,
      fromLevel: 1,
      toLevel: 3,
      reason: 'Бій з Чемпіоном',
      changedBy: player,
      createdAt: t1,
    });
  });

  it('character-sheets › Setting the same level changes nothing', () => {
    expect(sheetAt(2).changePowerReserve(change(2, 'again'))).toBeNull();
  });

  it('character-sheets › Reason is optional', () => {
    for (const reason of ['', '  \n ']) {
      expect(sheet().changePowerReserve(change(1, reason))?.change.reason).toBe('');
    }
  });

  it('character-sheets › Reason length is checked', () => {
    expect(sheet().changePowerReserve(change(1, 'я'.repeat(300)))?.change.reason).toHaveLength(300);
    expect(() => sheet().changePowerReserve(change(1, 'я'.repeat(301)))).toThrow(/reason/);
    // Checked even when the level stays the same.
    expect(() => sheet().changePowerReserve(change(0, 'я'.repeat(301)))).toThrow(/reason/);
  });

  it('character-sheets › Power reserve level is checked', () => {
    for (const level of [-1, 6, 1.5]) {
      expect(() => sheet().changePowerReserve(change(level))).toThrow(InvalidSheetContentError);
    }
  });

  it('character-sheets › Edit form keeps the level', () => {
    const edited = SheetContent.of({
      ...SheetContent.blank('Sketch').toJSON(),
      abilities: 'Ink',
      powerReserve: 5,
    });
    const saved = sheetAt(2).withContent(edited, t1);
    expect(saved.content).toMatchObject({ abilities: 'Ink', powerReserve: 2 });
  });
});
