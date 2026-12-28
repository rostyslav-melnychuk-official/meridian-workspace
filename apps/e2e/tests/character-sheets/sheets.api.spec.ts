import { ProblemSchema, SheetDetailSchema } from '@meridian/api-schemas';
import { signIn, uniqueUser } from '../../fixtures/auth.js';
import { expect, me, test, type TestUser } from '../../fixtures/access.js';
import { removeMember, join } from '../../fixtures/campaigns.js';
import {
  assignSheet,
  assignSheetRes,
  campaignWith,
  createSheet,
  createSheetRes,
  deleteSheetRes,
  getSheet,
  getSheetRes,
  listSheets,
  listSheetsRes,
  setPowerReserveRes,
  setSheetStatusRes,
  updateSheetRes,
} from '../../fixtures/sheets.js';

/** The problem+json body, with the HTTP status it came with (which it repeats). */
async function problemOf(res: { status(): number; json(): Promise<unknown> }) {
  const problem = ProblemSchema.parse(await res.json());
  expect(problem.status).toBe(res.status());
  return problem;
}

const extendedTest = test.extend<{ player2: TestUser }>({
  player2: async ({ playwright, baseURL }, use) => {
    const request = await playwright.request.newContext({ baseURL });
    const name = uniqueUser('player2');
    await signIn(request, name);
    await use({ name, id: (await me(request)).id, request });
    await request.dispose();
  },
});

extendedTest.describe('character-sheets', () => {
  extendedTest(
    "character-sheets › Player cannot see another player's sheet",
    async ({ gm, player, player2, baseURL }) => {
      const campaign = await campaignWith(gm.request, baseURL, player.request, player2.request);
      const theirs = await createSheet(player2.request, baseURL, campaign.id);
      const unassigned = await createSheet(gm.request, baseURL, campaign.id);

      expect(await problemOf(await getSheetRes(player.request, theirs.id))).toMatchObject({
        status: 404,
        code: 'SHEET_NOT_FOUND',
      });
      expect(await problemOf(await getSheetRes(player.request, unassigned.id))).toMatchObject({
        code: 'SHEET_NOT_FOUND',
      });
      expect(await listSheets(player.request, campaign.id)).toEqual([]);
      expect((await listSheets(gm.request, campaign.id)).map((s) => s.id).sort()).toEqual(
        [theirs.id, unassigned.id].sort(),
      );
    },
  );

  extendedTest(
    "character-sheets › Admin cannot see other people's sheets",
    async ({ admin, gm, player, baseURL }) => {
      const campaign = await campaignWith(gm.request, baseURL, player.request);
      const sheet = await createSheet(player.request, baseURL, campaign.id);

      // Every permission, but no relationship to the campaign (ADR-020).
      expect(await problemOf(await getSheetRes(admin, sheet.id))).toMatchObject({
        status: 404,
        code: 'SHEET_NOT_FOUND',
      });
      expect(await problemOf(await listSheetsRes(admin, campaign.id))).toMatchObject({
        status: 404,
        code: 'CAMPAIGN_NOT_FOUND',
      });
    },
  );

  extendedTest('character-sheets › Stale save is refused', async ({ gm, player, baseURL }) => {
    const campaign = await campaignWith(gm.request, baseURL, player.request);
    const sheet = await createSheet(player.request, baseURL, campaign.id);

    // The GM saves first, from the same version.
    const first = await updateSheetRes(gm.request, baseURL, sheet.id, sheet.version, {
      ...sheet.content,
      abilities: 'Сила грому',
    });
    expect(first.status()).toBe(200);
    const stale = await updateSheetRes(player.request, baseURL, sheet.id, sheet.version, {
      ...sheet.content,
      realName: 'Рен Оказакі',
    });

    expect(await problemOf(stale)).toMatchObject({ status: 409, code: 'SHEET_VERSION_CONFLICT' });
    const now = await getSheet(player.request, sheet.id);
    expect(now.content).toMatchObject({ abilities: 'Сила грому', realName: '' });
    expect(now.version).toBe(SheetDetailSchema.parse(await first.json()).version);
  });

  extendedTest('character-sheets › Edit form keeps the level', async ({ gm, player, baseURL }) => {
    const campaign = await campaignWith(gm.request, baseURL, player.request);
    const sheet = await createSheet(player.request, baseURL, campaign.id);
    const changed = await setPowerReserveRes(player.request, baseURL, sheet.id, 2);
    expect(changed.status(), await changed.text()).toBe(200);
    const { version } = SheetDetailSchema.parse(await changed.json());

    const saved = await updateSheetRes(player.request, baseURL, sheet.id, version, {
      ...sheet.content,
      abilities: 'Сила грому',
      powerReserve: 5,
    });

    expect(saved.status(), await saved.text()).toBe(200);
    expect((await getSheet(player.request, sheet.id)).content).toMatchObject({
      abilities: 'Сила грому',
      powerReserve: 2,
    });
  });

  extendedTest('character-sheets › Reason length is checked', async ({ gm, player, baseURL }) => {
    const campaign = await campaignWith(gm.request, baseURL, player.request);
    const sheet = await createSheet(player.request, baseURL, campaign.id);
    const other = sheet.content.powerReserve === 3 ? 4 : 3;

    const refused = await problemOf(
      await setPowerReserveRes(player.request, baseURL, sheet.id, other, 'ї'.repeat(301)),
    );

    expect(refused).toMatchObject({ status: 400, code: 'VALIDATION_FAILED' });
    expect(refused.errors?.map((e) => e.path)).toEqual(['reason']);
    expect(await getSheet(player.request, sheet.id)).toMatchObject({
      version: sheet.version,
      content: { powerReserve: sheet.content.powerReserve },
    });
  });

  extendedTest(
    'character-sheets › Setting the same level changes nothing',
    async ({ gm, player, baseURL }) => {
      const campaign = await campaignWith(gm.request, baseURL, player.request);
      const sheet = await createSheet(player.request, baseURL, campaign.id);
      const first = await setPowerReserveRes(player.request, baseURL, sheet.id, 2, 'Бій');
      expect(first.status(), await first.text()).toBe(200);
      const { version } = SheetDetailSchema.parse(await first.json());

      const again = await setPowerReserveRes(player.request, baseURL, sheet.id, 2, 'Ще раз');

      expect(again.status(), await again.text()).toBe(200);
      expect(SheetDetailSchema.parse(await again.json()).version).toBe(version);
    },
  );

  extendedTest(
    'character-sheets › Player already has an active sheet',
    async ({ gm, player, baseURL }) => {
      const campaign = await campaignWith(gm.request, baseURL, player.request);
      await createSheet(player.request, baseURL, campaign.id);

      expect(
        await problemOf(await createSheetRes(player.request, baseURL, campaign.id)),
      ).toMatchObject({ status: 409, code: 'ACTIVE_SHEET_EXISTS' });
      // Nor can the GM hand them a second one.
      const spare = await createSheet(gm.request, baseURL, campaign.id);
      expect(
        await problemOf(await assignSheetRes(gm.request, baseURL, spare.id, player.id)),
      ).toMatchObject({ status: 409, code: 'ACTIVE_SHEET_EXISTS' });
      expect(await listSheets(player.request, campaign.id)).toHaveLength(1);
    },
  );

  extendedTest('character-sheets › GM archives a fallen hero', async ({ gm, player, baseURL }) => {
    const campaign = await campaignWith(gm.request, baseURL, player.request);
    const sheet = await createSheet(player.request, baseURL, campaign.id);

    const archived = await setSheetStatusRes(gm.request, baseURL, sheet.id, 'archived');
    expect(archived.status()).toBe(200);

    // The player still sees it, read-only, and may start a new character.
    const seen = await getSheet(player.request, sheet.id);
    expect(seen).toMatchObject({ status: 'archived', myAccess: 'read' });
    expect(
      await problemOf(await setPowerReserveRes(player.request, baseURL, sheet.id, 3)),
    ).toMatchObject({ status: 422, code: 'SHEET_ARCHIVED' });
    expect(
      await problemOf(
        await updateSheetRes(player.request, baseURL, sheet.id, seen.version, seen.content),
      ),
    ).toMatchObject({ code: 'SHEET_ARCHIVED' });
    await createSheet(player.request, baseURL, campaign.id);
    // Restoring the fallen hero would make two active sheets.
    expect(
      await problemOf(await setSheetStatusRes(gm.request, baseURL, sheet.id, 'active')),
    ).toMatchObject({ status: 409, code: 'ACTIVE_SHEET_EXISTS' });
  });

  extendedTest(
    'character-sheets › Removed player loses access to their sheet',
    async ({ gm, player, baseURL }) => {
      const campaign = await campaignWith(gm.request, baseURL, player.request);
      const sheet = await createSheet(player.request, baseURL, campaign.id);

      expect((await removeMember(gm.request, baseURL, campaign.id, player.id)).status()).toBe(204);

      expect(await problemOf(await getSheetRes(player.request, sheet.id))).toMatchObject({
        status: 404,
        code: 'SHEET_NOT_FOUND',
      });
      // The GM still has it, marked as a former member's.
      const [row] = await listSheets(gm.request, campaign.id);
      expect(row?.assignee).toMatchObject({ userId: player.id, isMember: false });
    },
  );

  extendedTest(
    'character-sheets › Returning player gets their sheet back',
    async ({ gm, player, baseURL }) => {
      const campaign = await campaignWith(gm.request, baseURL, player.request);
      const sheet = await createSheet(player.request, baseURL, campaign.id);
      expect((await removeMember(gm.request, baseURL, campaign.id, player.id)).status()).toBe(204);

      await join(player.request, baseURL, campaign.inviteCode ?? '');

      expect(await getSheet(player.request, sheet.id)).toMatchObject({
        id: sheet.id,
        myAccess: 'edit',
        assignee: { userId: player.id, isMember: true },
      });
    },
  );

  extendedTest(
    'character-sheets › Player cannot assign sheets',
    async ({ gm, player, player2, baseURL }) => {
      const campaign = await campaignWith(gm.request, baseURL, player.request, player2.request);
      const mine = await createSheet(player.request, baseURL, campaign.id);

      expect(
        await problemOf(await assignSheetRes(player.request, baseURL, mine.id, player2.id)),
      ).toMatchObject({ status: 403, code: 'CAMPAIGN_GM_REQUIRED' });
      expect(
        await problemOf(await setSheetStatusRes(player.request, baseURL, mine.id, 'archived')),
      ).toMatchObject({ status: 403, code: 'CAMPAIGN_GM_REQUIRED' });
      expect(await problemOf(await deleteSheetRes(player.request, baseURL, mine.id))).toMatchObject(
        { status: 403, code: 'CAMPAIGN_GM_REQUIRED' },
      );
      expect((await getSheet(player.request, mine.id)).assignee?.userId).toBe(player.id);
    },
  );

  extendedTest('character-sheets › Assignee must be a player', async ({ gm, player, baseURL }) => {
    const campaign = await campaignWith(gm.request, baseURL);
    const sheet = await createSheet(gm.request, baseURL, campaign.id);

    expect(
      await problemOf(await assignSheetRes(gm.request, baseURL, sheet.id, player.id)),
    ).toMatchObject({ status: 422, code: 'NOT_A_PLAYER' });
    expect(
      await problemOf(await assignSheetRes(gm.request, baseURL, sheet.id, gm.id)),
    ).toMatchObject({ code: 'NOT_A_PLAYER' });
    expect((await assignSheet(gm.request, baseURL, sheet.id, null)).assignee).toBeNull();
  });
});
