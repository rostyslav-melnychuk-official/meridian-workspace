import { Logger } from '@nestjs/common';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { Sheet } from '../../domain/sheet.js';
import { actors, codeOf, content, useCaseKit, users } from './__testing__/use-case-kit.js';

type Kit = ReturnType<typeof useCaseKit>;

/** A sheet assigned to player 1 at `level`, with no records; returns its id. */
async function sheetAt(kit: Kit, level: number): Promise<string> {
  const id = await kit.sheetOf('player1');
  if (level > 0) {
    await kit.setPowerReserve.execute({ actor: actors.gm, sheetId: id, level, reason: '' });
    kit.sheets.changes = [];
  }
  return id;
}

afterEach(() => {
  vi.restoreAllMocks();
});

describe('setting the power reserve', () => {
  it('character-sheets › Player marks power reserve during play', async () => {
    const kit = useCaseKit();
    const id = await sheetAt(kit, 1);
    const before = await kit.sheets.findById(id);

    const view = await kit.setPowerReserve.execute({
      actor: actors.player1,
      sheetId: id,
      level: 2,
      reason: '',
    });

    expect(view.sheet.version).toBe((before?.version ?? 0) + 1);
    const gm = await kit.get.execute({ actor: actors.gm, sheetId: id });
    expect(gm.sheet.content.toJSON()).toEqual({ ...before?.content.toJSON(), powerReserve: 2 });
  });

  it('character-sheets › Injury is recorded with its reason', async () => {
    const kit = useCaseKit();
    const id = await sheetAt(kit, 1);

    const { sheet } = await kit.setPowerReserve.execute({
      actor: actors.player1,
      sheetId: id,
      level: 3,
      reason: 'Бій з Чемпіоном',
    });

    expect(kit.sheets.changes).toEqual([
      {
        id: expect.any(String) as string,
        sheetId: id,
        sheetVersion: sheet.version,
        fromLevel: 1,
        toLevel: 3,
        reason: 'Бій з Чемпіоном',
        changedBy: users.player1,
        createdAt: kit.clock.now(),
      },
    ]);
  });

  it('character-sheets › Recovery is recorded', async () => {
    const kit = useCaseKit();
    const id = await sheetAt(kit, 4);

    await kit.setPowerReserve.execute({
      actor: actors.gm,
      sheetId: id,
      level: 0,
      reason: 'Fully recovered',
    });

    expect(kit.sheets.changes).toMatchObject([
      { fromLevel: 4, toLevel: 0, reason: 'Fully recovered', changedBy: users.gm },
    ]);
  });

  it('character-sheets › Refused change is not recorded', async () => {
    const kit = useCaseKit();
    const id = await sheetAt(kit, 1);
    await kit.setStatus.execute({ actor: actors.gm, sheetId: id, status: 'archived' });

    const refused = kit.setPowerReserve.execute({
      actor: actors.player1,
      sheetId: id,
      level: 3,
      reason: 'x',
    });

    await expect(codeOf(refused)).resolves.toBe('SHEET_ARCHIVED');
    expect((await kit.sheets.findById(id))?.content.powerReserve).toBe(1);
    expect(kit.sheets.changes).toEqual([]);
  });

  it("refuses to change another player's sheet, and records nothing", async () => {
    const kit = useCaseKit();
    const id = await sheetAt(kit, 1);
    const refused = kit.setPowerReserve.execute({
      actor: actors.player2,
      sheetId: id,
      level: 3,
      reason: '',
    });
    await expect(codeOf(refused)).resolves.toBe('SHEET_NOT_FOUND');
    expect(kit.sheets.changes).toEqual([]);
  });

  it('character-sheets › Power reserve level is checked', async () => {
    const kit = useCaseKit();
    const id = await sheetAt(kit, 0);
    for (const level of [-1, 6, 2.5]) {
      await expect(
        codeOf(
          kit.setPowerReserve.execute({ actor: actors.player1, sheetId: id, level, reason: '' }),
        ),
      ).resolves.toBe('VALIDATION_FAILED');
    }
    expect((await kit.sheets.findById(id))?.content.powerReserve).toBe(0);
    expect(kit.sheets.changes).toEqual([]);
  });

  it('character-sheets › Setting the same level changes nothing', async () => {
    const kit = useCaseKit();
    const id = await sheetAt(kit, 2);
    const before = await kit.sheets.findById(id);

    const view = await kit.setPowerReserve.execute({
      actor: actors.player1,
      sheetId: id,
      level: 2,
      reason: 'again',
    });

    expect(view.sheet).toEqual(before);
    expect(await kit.sheets.findById(id)).toEqual(before);
    expect(kit.sheets.changes).toEqual([]);
  });

  /** Runs `between` once, just before the first save of a power reserve change. */
  function raceWith(kit: Kit, between: () => Promise<unknown>): void {
    const save = kit.sheets.savePowerReserve.bind(kit.sheets);
    vi.spyOn(kit.sheets, 'savePowerReserve').mockImplementationOnce(
      async (sheet: Sheet, expected, change) => {
        await between();
        return save(sheet, expected, change);
      },
    );
  }

  it('retries when a content save lands in between, keeping both', async () => {
    const kit = useCaseKit();
    const id = await sheetAt(kit, 0);
    raceWith(kit, () =>
      kit.update.execute({
        actor: actors.player1,
        sheetId: id,
        expectedVersion: 2,
        content: content('Ink'),
      }),
    );

    const view = await kit.setPowerReserve.execute({
      actor: actors.gm,
      sheetId: id,
      level: 3,
      reason: '',
    });

    expect(view.sheet.content).toMatchObject({ heroName: 'Ink', powerReserve: 3 });
    expect(kit.sheets.changes).toHaveLength(1);
  });

  it('records the level it really replaced when another change lands in between', async () => {
    const kit = useCaseKit();
    const id = await sheetAt(kit, 1);
    raceWith(kit, () =>
      kit.setPowerReserve.execute({ actor: actors.player1, sheetId: id, level: 2, reason: 'a' }),
    );

    await kit.setPowerReserve.execute({ actor: actors.gm, sheetId: id, level: 4, reason: 'b' });

    expect(kit.sheets.changes).toMatchObject([
      { fromLevel: 1, toLevel: 2, reason: 'a' },
      { fromLevel: 2, toLevel: 4, reason: 'b' },
    ]);
  });

  it('logs the change without its reason', async () => {
    const kit = useCaseKit();
    const id = await sheetAt(kit, 0);
    const log = vi.spyOn(Logger.prototype, 'log').mockImplementation(() => undefined);

    await kit.setPowerReserve.execute({
      actor: actors.player1,
      sheetId: id,
      level: 3,
      reason: 'Таємна рана',
    });

    expect(log).toHaveBeenCalledWith(
      { sheetId: id, actorId: users.player1, level: 3 },
      'power reserve set',
    );
    expect(JSON.stringify(log.mock.calls)).not.toContain('Таємна');
  });
});
