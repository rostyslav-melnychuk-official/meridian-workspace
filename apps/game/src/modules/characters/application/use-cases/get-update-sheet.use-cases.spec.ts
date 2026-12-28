import { describe, expect, it } from 'vitest';
import { actors, campaigns, codeOf, content, useCaseKit } from './__testing__/use-case-kit.js';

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
        codeOf(kit.setPowerReserve.execute({ actor, sheetId: id, level: 1, reason: '' })),
      ).resolves.toBe('SHEET_ARCHIVED');
    }
    expect((await kit.sheets.findById(id))?.version).toBe(3);
  });

  it('character-sheets › Edit form keeps the level', async () => {
    const kit = useCaseKit();
    const id = await kit.sheetOf('player1');
    const at2 = await kit.setPowerReserve.execute({
      actor: actors.player1,
      sheetId: id,
      level: 2,
      reason: '',
    });

    const view = await kit.update.execute({
      actor: actors.player1,
      sheetId: id,
      expectedVersion: at2.sheet.version,
      content: content('Sketch', { abilities: 'Чорнила', powerReserve: 5 }),
    });

    expect(view.sheet.content).toMatchObject({ abilities: 'Чорнила', powerReserve: 2 });
    expect(kit.sheets.changes).toHaveLength(1);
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
});
