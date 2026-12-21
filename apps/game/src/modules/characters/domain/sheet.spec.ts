import { describe, expect, it } from 'vitest';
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

describe('Sheet', () => {
  it('starts active at version 1', () => {
    expect(sheet()).toMatchObject({ status: 'active', version: 1, assigneeId: null });
  });

  it('adds one to the version on every change', () => {
    const changed = sheet()
      .withContent(SheetContent.blank('Ink'), t1)
      .withPowerReserve(2, t1)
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
});
