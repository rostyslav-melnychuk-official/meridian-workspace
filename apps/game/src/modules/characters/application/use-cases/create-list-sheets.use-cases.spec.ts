import { describe, expect, it } from 'vitest';
import {
  actors,
  campaigns,
  codeOf,
  content,
  useCaseKit,
  users,
} from './__testing__/use-case-kit.js';

describe('creating and listing sheets', () => {
  it('character-sheets › GM creates a sheet', async () => {
    const kit = useCaseKit();
    const view = await kit.create.execute({
      actor: actors.gm,
      campaignId: campaigns.a,
      content: content('Sketch'),
    });

    expect(view.sheet).toMatchObject({ status: 'active', assigneeId: null, version: 1 });
    expect(view.access).toBe('manage');
    const players = await Promise.all(
      [actors.player1, actors.player2].map((actor) =>
        kit.list.execute({ actor, campaignId: campaigns.a }),
      ),
    );
    expect(players.flat()).toEqual([]);
  });

  it('character-sheets › Non-member cannot create a sheet', async () => {
    const kit = useCaseKit();
    for (const actor of [actors.stranger, actors.admin]) {
      await expect(
        codeOf(kit.create.execute({ actor, campaignId: campaigns.a, content: content('X') })),
      ).resolves.toBe('CAMPAIGN_NOT_FOUND');
    }
    await expect(
      codeOf(kit.create.execute({ actor: actors.gm, campaignId: 'nope', content: content('X') })),
    ).resolves.toBe('CAMPAIGN_NOT_FOUND');
    expect(kit.sheets.sheets.size).toBe(0);
  });

  it('refuses invalid content with every field named', async () => {
    const kit = useCaseKit();
    const error = await kit.create
      .execute({ actor: actors.gm, campaignId: campaigns.a, content: content(' ', { brawler: 9 }) })
      .catch((e: unknown) => e);
    expect(error).toMatchObject({ code: 'VALIDATION_FAILED' });
    expect((error as Error).message).toBe('heroName: fill this in; brawler: out of range');
    expect(kit.sheets.sheets.size).toBe(0);
  });

  it('character-sheets › Player creates their own sheet', async () => {
    const kit = useCaseKit();
    const view = await kit.create.execute({
      actor: actors.player1,
      campaignId: campaigns.a,
      content: content('Sketch'),
    });

    expect(view.sheet.assigneeId).toBe(users.player1);
    expect(view.access).toBe('edit');
    expect(view.sheet.createdBy).toBe(users.player1);
  });

  it('character-sheets › Player already has an active sheet', async () => {
    const kit = useCaseKit();
    await kit.sheetOf('player1');

    await expect(
      codeOf(
        kit.create.execute({
          actor: actors.player1,
          campaignId: campaigns.a,
          content: content('Two'),
        }),
      ),
    ).resolves.toBe('ACTIVE_SHEET_EXISTS');
    expect(kit.sheets.sheets.size).toBe(1);
  });

  it('character-sheets › Sheets in different campaigns', async () => {
    const kit = useCaseKit();
    await kit.sheetOf('player1');

    await kit.create.execute({
      actor: actors.player1,
      campaignId: campaigns.b,
      content: content('B'),
    });

    const a = await kit.list.execute({ actor: actors.player1, campaignId: campaigns.a });
    const b = await kit.list.execute({ actor: actors.player1, campaignId: campaigns.b });
    expect([a.length, b.length]).toEqual([1, 1]);
  });

  it('character-sheets › Sheet stays in its campaign', async () => {
    const kit = useCaseKit();
    await kit.create.execute({
      actor: actors.gm,
      campaignId: campaigns.a,
      content: content('Sketch'),
    });

    const b = await kit.list.execute({ actor: actors.gm, campaignId: campaigns.b });
    const a = await kit.list.execute({ actor: actors.gm, campaignId: campaigns.a });
    expect(b).toEqual([]);
    expect(a.map((v) => v.sheet.content.heroName)).toEqual(['Sketch']);
  });

  it('character-sheets › GM lists every sheet', async () => {
    const kit = useCaseKit();
    await kit.create.execute({
      actor: actors.gm,
      campaignId: campaigns.a,
      content: content('Draft'),
    });
    await kit.sheetOf('player1', 'Sketch');
    await kit.sheetOf('player2', 'Anvil');
    const retired = await kit.create.execute({
      actor: actors.gm,
      campaignId: campaigns.a,
      content: content('Retired'),
    });
    await kit.setStatus.execute({
      actor: actors.gm,
      sheetId: retired.sheet.id,
      status: 'archived',
    });

    const views = await kit.list.execute({ actor: actors.gm, campaignId: campaigns.a });

    expect(
      views.map((v) => [v.sheet.content.heroName, v.sheet.status, v.sheet.assigneeId, v.access]),
    ).toEqual([
      ['Anvil', 'active', users.player2, 'manage'],
      ['Draft', 'active', null, 'manage'],
      ['Retired', 'archived', null, 'manage'],
      ['Sketch', 'active', users.player1, 'manage'],
    ]);
  });

  it('character-sheets › Player lists only their own sheets', async () => {
    const kit = useCaseKit();
    const old = await kit.sheetOf('player1', 'Old');
    await kit.setStatus.execute({ actor: actors.gm, sheetId: old, status: 'archived' });
    await kit.sheetOf('player1', 'Sketch');
    await kit.sheetOf('player2', 'Anvil');
    await kit.create.execute({
      actor: actors.gm,
      campaignId: campaigns.a,
      content: content('Draft'),
    });

    const views = await kit.list.execute({ actor: actors.player1, campaignId: campaigns.a });

    expect(views.map((v) => [v.sheet.content.heroName, v.access])).toEqual([
      ['Old', 'read'],
      ['Sketch', 'edit'],
    ]);
  });

  it("character-sheets › Admin cannot see other people's sheets", async () => {
    const kit = useCaseKit();
    await kit.sheetOf('player1');
    await expect(
      codeOf(kit.list.execute({ actor: actors.admin, campaignId: campaigns.a })),
    ).resolves.toBe('CAMPAIGN_NOT_FOUND');
  });
});
