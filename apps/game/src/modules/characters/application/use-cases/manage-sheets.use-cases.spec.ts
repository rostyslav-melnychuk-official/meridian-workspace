import { describe, expect, it } from 'vitest';
import {
  actors,
  campaigns,
  codeOf,
  content,
  useCaseKit,
  users,
} from './__testing__/use-case-kit.js';

describe('managing sheets', () => {
  const draft = async (kit: ReturnType<typeof useCaseKit>, heroName = 'Draft') =>
    (
      await kit.create.execute({
        actor: actors.gm,
        campaignId: campaigns.a,
        content: content(heroName),
      })
    ).sheet.id;

  it('character-sheets › GM assigns a sheet to a player', async () => {
    const kit = useCaseKit();
    const id = await draft(kit);

    const view = await kit.assign.execute({
      actor: actors.gm,
      sheetId: id,
      assigneeId: users.player1,
    });

    expect(view.sheet.assigneeId).toBe(users.player1);
    expect(view.assigneeIsMember).toBe(true);
    const player = await kit.get.execute({ actor: actors.player1, sheetId: id });
    expect(player.access).toBe('edit');
  });

  it('character-sheets › GM moves a sheet to another player', async () => {
    const kit = useCaseKit();
    const id = await kit.sheetOf('player1');

    await kit.assign.execute({ actor: actors.gm, sheetId: id, assigneeId: users.player2 });

    await expect(kit.get.execute({ actor: actors.player2, sheetId: id })).resolves.toMatchObject({
      access: 'edit',
    });
    await expect(codeOf(kit.get.execute({ actor: actors.player1, sheetId: id }))).resolves.toBe(
      'SHEET_NOT_FOUND',
    );
  });

  it('character-sheets › GM unassigns a sheet', async () => {
    const kit = useCaseKit();
    const id = await kit.sheetOf('player1');

    const view = await kit.assign.execute({ actor: actors.gm, sheetId: id, assigneeId: null });

    expect(view.sheet.assigneeId).toBeNull();
    await expect(codeOf(kit.get.execute({ actor: actors.player1, sheetId: id }))).resolves.toBe(
      'SHEET_NOT_FOUND',
    );
  });

  it('character-sheets › Assignee must be a player', async () => {
    const kit = useCaseKit();
    const id = await draft(kit);
    for (const assigneeId of [users.stranger, users.gm, 'not-a-uuid']) {
      await expect(
        codeOf(kit.assign.execute({ actor: actors.gm, sheetId: id, assigneeId })),
      ).resolves.toBe('NOT_A_PLAYER');
    }
    expect((await kit.sheets.findById(id))?.assigneeId).toBeNull();
  });

  it('character-sheets › Player cannot assign sheets', async () => {
    const kit = useCaseKit();
    const id = await kit.sheetOf('player1');
    for (const assigneeId of [null, users.player2]) {
      await expect(
        codeOf(kit.assign.execute({ actor: actors.player1, sheetId: id, assigneeId })),
      ).resolves.toBe('CAMPAIGN_GM_REQUIRED');
    }
    expect((await kit.sheets.findById(id))?.assigneeId).toBe(users.player1);
  });

  it('character-sheets › Assigning a second active sheet is refused', async () => {
    const kit = useCaseKit();
    const first = await kit.sheetOf('player1', 'First');
    const second = await draft(kit, 'Second');

    await expect(
      codeOf(kit.assign.execute({ actor: actors.gm, sheetId: second, assigneeId: users.player1 })),
    ).resolves.toBe('ACTIVE_SHEET_EXISTS');
    expect((await kit.sheets.findById(first))?.assigneeId).toBe(users.player1);
    expect((await kit.sheets.findById(second))?.assigneeId).toBeNull();
  });

  it('keeps the version when assigning to the current assignee or setting the same status', async () => {
    const kit = useCaseKit();
    const id = await kit.sheetOf('player1');
    await kit.assign.execute({ actor: actors.gm, sheetId: id, assigneeId: users.player1 });
    await kit.setStatus.execute({ actor: actors.gm, sheetId: id, status: 'active' });
    expect((await kit.sheets.findById(id))?.version).toBe(2);
  });

  it('character-sheets › GM archives a fallen hero', async () => {
    const kit = useCaseKit();
    const id = await kit.sheetOf('player1');

    await kit.setStatus.execute({ actor: actors.gm, sheetId: id, status: 'archived' });

    const view = await kit.get.execute({ actor: actors.player1, sheetId: id });
    expect([view.sheet.status, view.access]).toEqual(['archived', 'read']);
    const fresh = await kit.create.execute({
      actor: actors.player1,
      campaignId: campaigns.a,
      content: content('New hero'),
    });
    expect(fresh.sheet.assigneeId).toBe(users.player1);
  });

  it('character-sheets › GM restores an archived sheet', async () => {
    const kit = useCaseKit();
    const id = await kit.sheetOf('player1');
    await kit.setStatus.execute({ actor: actors.gm, sheetId: id, status: 'archived' });

    const view = await kit.setStatus.execute({ actor: actors.gm, sheetId: id, status: 'active' });

    expect(view.sheet.status).toBe('active');
    await kit.update.execute({
      actor: actors.player1,
      sheetId: id,
      expectedVersion: 4,
      content: content('Back'),
    });
  });

  it('character-sheets › Restoring a second active sheet is refused', async () => {
    const kit = useCaseKit();
    const old = await kit.sheetOf('player1', 'Old');
    await kit.setStatus.execute({ actor: actors.gm, sheetId: old, status: 'archived' });
    await kit.create.execute({
      actor: actors.player1,
      campaignId: campaigns.a,
      content: content('New'),
    });

    await expect(
      codeOf(kit.setStatus.execute({ actor: actors.gm, sheetId: old, status: 'active' })),
    ).resolves.toBe('ACTIVE_SHEET_EXISTS');
    expect((await kit.sheets.findById(old))?.status).toBe('archived');
  });

  it('character-sheets › Player cannot archive their sheet', async () => {
    const kit = useCaseKit();
    const id = await kit.sheetOf('player1');
    await expect(
      codeOf(kit.setStatus.execute({ actor: actors.player1, sheetId: id, status: 'archived' })),
    ).resolves.toBe('CAMPAIGN_GM_REQUIRED');
    expect((await kit.sheets.findById(id))?.status).toBe('active');
  });

  it('character-sheets › GM deletes a sheet', async () => {
    const kit = useCaseKit();
    const id = await kit.sheetOf('player1');

    await kit.remove.execute({ actor: actors.gm, sheetId: id });

    for (const actor of [actors.gm, actors.player1]) {
      await expect(codeOf(kit.get.execute({ actor, sheetId: id }))).resolves.toBe(
        'SHEET_NOT_FOUND',
      );
    }
  });

  it('character-sheets › Player cannot delete their sheet', async () => {
    const kit = useCaseKit();
    const id = await kit.sheetOf('player1');
    await expect(codeOf(kit.remove.execute({ actor: actors.player1, sheetId: id }))).resolves.toBe(
      'CAMPAIGN_GM_REQUIRED',
    );
    await expect(kit.sheets.findById(id)).resolves.not.toBeNull();
  });

  it('character-sheets › Removed player loses access to their sheet', async () => {
    const kit = useCaseKit();
    const id = await kit.sheetOf('player1');

    kit.membership.remove(campaigns.a, users.player1);

    await expect(codeOf(kit.get.execute({ actor: actors.player1, sheetId: id }))).resolves.toBe(
      'SHEET_NOT_FOUND',
    );
    const gm = await kit.get.execute({ actor: actors.gm, sheetId: id });
    expect([gm.sheet.assigneeId, gm.assigneeIsMember]).toEqual([users.player1, false]);
    const listed = await kit.list.execute({ actor: actors.gm, campaignId: campaigns.a });
    expect(listed.map((v) => v.assigneeIsMember)).toEqual([false]);
  });

  it('character-sheets › Returning player gets their sheet back', async () => {
    const kit = useCaseKit();
    const id = await kit.sheetOf('player1');
    kit.membership.remove(campaigns.a, users.player1);

    kit.membership.set(campaigns.a, users.player1, 'player');

    const view = await kit.get.execute({ actor: actors.player1, sheetId: id });
    expect([view.access, view.assigneeIsMember]).toEqual(['edit', true]);
    await kit.setPowerReserve.execute({ actor: actors.player1, sheetId: id, level: 1, reason: '' });
  });

  it("lets the GM reassign a former member's sheet", async () => {
    const kit = useCaseKit();
    const id = await kit.sheetOf('player1');
    kit.membership.remove(campaigns.a, users.player1);

    const view = await kit.assign.execute({
      actor: actors.gm,
      sheetId: id,
      assigneeId: users.player2,
    });

    expect([view.sheet.assigneeId, view.assigneeIsMember]).toEqual([users.player2, true]);
  });
});
