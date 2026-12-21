import { describe, expect, it } from 'vitest';
import {
  actors,
  campaigns,
  codeOf,
  content,
  useCaseKit,
  users,
} from './__testing__/use-case-kit.js';

describe('reading and editing sheets', () => {
  it("character-sheets › Player cannot see another player's sheet", async () => {
    const kit = useCaseKit();
    const id = await kit.sheetOf('player2');
    await expect(codeOf(kit.get.execute({ actor: actors.player1, sheetId: id }))).resolves.toBe(
      'SHEET_NOT_FOUND',
    );
  });

  it('character-sheets › Player cannot see an unassigned sheet', async () => {
    const kit = useCaseKit();
    const { sheet } = await kit.create.execute({
      actor: actors.gm,
      campaignId: campaigns.a,
      content: content('Draft'),
    });
    await expect(
      codeOf(kit.get.execute({ actor: actors.player1, sheetId: sheet.id })),
    ).resolves.toBe('SHEET_NOT_FOUND');
  });

  it("character-sheets › Admin cannot see other people's sheets", async () => {
    const kit = useCaseKit();
    const id = await kit.sheetOf('player1');
    for (const sheetId of [id, 'not-a-uuid', '00000000-0000-7000-8000-00000000ffff']) {
      await expect(codeOf(kit.get.execute({ actor: actors.admin, sheetId }))).resolves.toBe(
        'SHEET_NOT_FOUND',
      );
    }
  });

  it('character-sheets › Player edits a sheet assigned to them', async () => {
    const kit = useCaseKit();
    const id = await kit.sheetOf('player1');

    const view = await kit.update.execute({
      actor: actors.player1,
      sheetId: id,
      expectedVersion: 2,
      content: content('Ink', { stuntman: 4, abilities: 'Тіло виділяє чорнила' }),
    });

    expect(view.sheet.version).toBe(3);
    const gmView = await kit.get.execute({ actor: actors.gm, sheetId: id });
    expect(gmView.sheet.content).toMatchObject({
      heroName: 'Ink',
      stuntman: 4,
      abilities: 'Тіло виділяє чорнила',
    });
  });

  it("character-sheets › GM edits a player's sheet", async () => {
    const kit = useCaseKit();
    const id = await kit.sheetOf('player1');

    await kit.update.execute({
      actor: actors.gm,
      sheetId: id,
      expectedVersion: 2,
      content: content('Sketch', { limitations: 'Не впевнений в собі' }),
    });

    const view = await kit.get.execute({ actor: actors.player1, sheetId: id });
    expect(view.sheet.content.limitations).toBe('Не впевнений в собі');
  });

  it('character-sheets › Player cannot edit a sheet assigned to someone else', async () => {
    const kit = useCaseKit();
    const id = await kit.sheetOf('player2');
    await expect(
      codeOf(
        kit.update.execute({
          actor: actors.player1,
          sheetId: id,
          expectedVersion: 2,
          content: content('X'),
        }),
      ),
    ).resolves.toBe('SHEET_NOT_FOUND');
    expect((await kit.sheets.findById(id))?.content.heroName).toBe('Sketch');
  });

  it('character-sheets › Archived sheet is read-only', async () => {
    const kit = useCaseKit();
    const id = await kit.sheetOf('player1');
    await kit.setStatus.execute({ actor: actors.gm, sheetId: id, status: 'archived' });

    for (const actor of [actors.gm, actors.player1]) {
      await expect(
        codeOf(
          kit.update.execute({ actor, sheetId: id, expectedVersion: 3, content: content('X') }),
        ),
      ).resolves.toBe('SHEET_ARCHIVED');
      await expect(
        codeOf(kit.setPowerReserve.execute({ actor, sheetId: id, level: 1 })),
      ).resolves.toBe('SHEET_ARCHIVED');
    }
    expect((await kit.sheets.findById(id))?.version).toBe(3);
  });

  it('character-sheets › Stale save is refused', async () => {
    const kit = useCaseKit();
    const id = await kit.sheetOf('player1');
    const opened = (await kit.get.execute({ actor: actors.gm, sheetId: id })).sheet.version;

    await kit.update.execute({
      actor: actors.player1,
      sheetId: id,
      expectedVersion: opened,
      content: content('P'),
    });
    await expect(
      codeOf(
        kit.update.execute({
          actor: actors.gm,
          sheetId: id,
          expectedVersion: opened,
          content: content('G'),
        }),
      ),
    ).resolves.toBe('SHEET_VERSION_CONFLICT');

    const stored = await kit.sheets.findById(id);
    expect([stored?.version, stored?.content.heroName]).toEqual([opened + 1, 'P']);
  });

  it('character-sheets › Player marks power reserve during play', async () => {
    const kit = useCaseKit();
    const id = await kit.sheetOf('player1');
    await kit.setPowerReserve.execute({ actor: actors.player1, sheetId: id, level: 1 });

    const view = await kit.setPowerReserve.execute({
      actor: actors.player1,
      sheetId: id,
      level: 2,
    });

    expect(view.sheet.content.powerReserve).toBe(2);
    expect(view.sheet.version).toBe(4);
    const gm = await kit.get.execute({ actor: actors.gm, sheetId: id });
    expect(gm.sheet.content).toMatchObject({ powerReserve: 2, heroName: 'Sketch' });
  });

  it('character-sheets › Power reserve level is checked', async () => {
    const kit = useCaseKit();
    const id = await kit.sheetOf('player1');
    for (const level of [-1, 6, 2.5]) {
      await expect(
        codeOf(kit.setPowerReserve.execute({ actor: actors.player1, sheetId: id, level })),
      ).resolves.toBe('VALIDATION_FAILED');
    }
    expect((await kit.sheets.findById(id))?.content.powerReserve).toBe(0);
  });

  it('retries a power reserve change when a save lands in between', async () => {
    const kit = useCaseKit();
    const id = await kit.sheetOf('player1');
    const save = kit.sheets.save.bind(kit.sheets);
    let raced = false;
    kit.sheets.save = async (sheet, expected) => {
      if (!raced) {
        raced = true;
        const stored = await kit.sheets.findById(id);
        if (stored) await save(stored.withContent(stored.content, kit.clock.now()), stored.version);
      }
      return save(sheet, expected);
    };

    const view = await kit.setPowerReserve.execute({ actor: actors.gm, sheetId: id, level: 3 });

    expect(view.sheet.content.powerReserve).toBe(3);
    expect(view.sheet.assigneeId).toBe(users.player1);
  });
});
