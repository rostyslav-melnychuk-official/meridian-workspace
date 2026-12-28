import { devices, type Locator, type Page } from '@playwright/test';
import { displayNameOf, signIn } from '../../fixtures/auth.js';
import { expect, test } from '../../fixtures/access.js';
import { collectPageErrors } from '../../fixtures/page-errors.js';
import { campaignWith, createSheet, uniqueHeroName } from '../../fixtures/sheets.js';

const onPhone = () => test.info().project.use.isMobile === true;

/** The narrowest phone the app is designed for (frontend-ui-kit). */
const SMALL_PHONE = { width: 360, height: 640 };

async function boxOf(locator: Locator) {
  const box = await locator.boundingBox();
  if (!box) throw new Error(`${String(locator)} is not on the screen`);
  return { ...box, right: box.x + box.width, bottom: box.y + box.height };
}

/** Whether the boxes share a line: each starts above the end of every other. */
function inOneRow(boxes: { y: number; bottom: number }[]): boolean {
  return Math.max(...boxes.map((b) => b.y)) < Math.min(...boxes.map((b) => b.bottom));
}

/** How far (px) the page, or one element's content, runs past its width; 0 when it fits. */
const sidewaysScroll = (page: Page): Promise<number> =>
  page.evaluate('document.documentElement.scrollWidth - document.documentElement.clientWidth');
const overflowOf = (locator: Locator): Promise<number> =>
  locator.evaluate(
    (el: { scrollWidth: number; clientWidth: number }) => el.scrollWidth - el.clientWidth,
  );

test.describe('character-sheets', () => {
  test('character-sheets › GM hands a sheet to a player @smoke', async ({
    browser,
    page,
    gm,
    player,
    baseURL,
  }) => {
    test.skip(onPhone(), 'the GM works on desktop; the player gets a phone context below');
    const errors = collectPageErrors(page);
    const campaign = await campaignWith(gm.request, baseURL, player.request);
    const hero = uniqueHeroName();
    const playerName = displayNameOf(player.name);

    // The GM creates the character on the campaign screen and hands it to the player.
    await signIn(page, gm.name, `/campaigns/${campaign.id}`);
    const panel = page.getByRole('region', { name: 'Characters' });
    await panel.getByRole('button', { name: 'New character' }).click();
    await page.getByLabel('Hero name').fill(hero);
    await page.getByRole('button', { name: 'Create character' }).click();
    const row = panel.getByRole('listitem').filter({ hasText: hero });
    await expect(row).toContainText('Unassigned');
    await row.getByRole('button', { name: `Actions for ${hero}` }).click();
    await page.getByRole('menuitem', { name: 'Assign to a player' }).click();
    await page
      .getByRole('dialog', { name: `Who plays ${hero}?` })
      .getByRole('button', { name: playerName })
      .click();
    await expect(row).toContainText(playerName);

    // The player opens it on their phone and marks the power reserve.
    const playerContext = await browser.newContext({
      ...devices['iPhone 15'],
      baseURL,
      locale: 'en-US',
    });
    const playerPage = await playerContext.newPage();
    const playerErrors = collectPageErrors(playerPage);
    await signIn(playerPage, player.name, `/campaigns/${campaign.id}`);
    await playerPage
      .getByRole('region', { name: 'Characters' })
      .getByRole('link', { name: hero })
      .click();
    await expect(playerPage.getByRole('heading', { level: 1, name: hero })).toBeVisible();
    await playerPage.getByRole('button', { name: 'Change', exact: true }).click();
    const popUp = playerPage.getByRole('dialog', { name: 'Change power reserve' });
    await popUp.getByRole('radio', { name: /Even if it breaks me!/ }).click();
    await popUp.getByLabel('What happened?').fill('Бій з Чемпіоном');
    await popUp.getByRole('button', { name: 'Save level' }).click();
    await expect(popUp).toBeHidden();
    await expect(playerPage.getByRole('region', { name: 'Power reserve' })).toContainText(
      'Even if it breaks me!',
    );

    // The GM sees it after reloading.
    await expect
      .poll(async () => {
        await page.reload();
        return row.textContent();
      })
      .toContain('Power reserve 3');
    expect(errors).toEqual([]);
    expect(playerErrors).toEqual([]);
    await playerContext.close();
  });

  test('character-sheets › Player without a character creates one', async ({
    page,
    gm,
    player,
    baseURL,
  }) => {
    test.skip(!onPhone(), 'a table flow: phones only');
    const errors = collectPageErrors(page);
    const campaign = await campaignWith(gm.request, baseURL, player.request);
    const hero = uniqueHeroName();

    await signIn(page, player.name, `/campaigns/${campaign.id}`);
    const panel = page.getByRole('region', { name: 'Characters' });
    await expect(panel).toContainText('You don’t have a character in this campaign yet.');
    await panel.getByRole('button', { name: 'Create my character' }).click();
    await page.getByLabel('Hero name').fill(hero);
    await page.getByRole('button', { name: 'Create character' }).click();

    await expect(page).toHaveURL(new RegExp(`/campaigns/${campaign.id}/sheets/[0-9a-f-]{36}$`));
    await expect(page.getByRole('heading', { level: 1, name: hero })).toBeVisible();
    await expect(page.getByRole('button', { name: 'Edit sheet' })).toBeVisible();
    await page.getByRole('link', { name: 'Back to the campaign' }).click();
    await expect(
      page.getByRole('region', { name: 'Characters' }).getByRole('link', { name: hero }),
    ).toBeVisible();
    await expect(page.getByRole('button', { name: 'Create my character' })).toHaveCount(0);
    expect(errors).toEqual([]);
  });

  test('character-sheets › Player edits a sheet assigned to them', async ({
    page,
    gm,
    player,
    baseURL,
  }) => {
    test.skip(!onPhone(), 'a table flow: phones only');
    const errors = collectPageErrors(page);
    const campaign = await campaignWith(gm.request, baseURL, player.request);
    const sheet = await createSheet(player.request, baseURL, campaign.id);

    await signIn(page, player.name, `/campaigns/${campaign.id}/sheets/${sheet.id}`);
    await page.getByRole('button', { name: 'Edit sheet' }).click();
    await page.getByLabel('Real name').fill('Рен Оказакі');
    await page.getByRole('button', { name: 'Increase Brawler' }).click();
    await page.getByRole('button', { name: 'Increase Brawler' }).click();
    await page.getByLabel('Origin').fill('Вижив після аварії на Меридіані.\nТепер чує місто.');
    await page.getByRole('button', { name: 'Add a move' }).click();
    await page.getByRole('textbox', { name: 'Signature moves, item 1' }).fill('Удар грому');
    await page.getByRole('button', { name: 'Save sheet' }).click();

    await expect(page.getByRole('button', { name: 'Edit sheet' })).toBeVisible();
    await page.reload();
    await expect(page.getByText('Рен Оказакі')).toBeVisible();
    await expect(page.getByRole('figure', { name: 'Brawler' })).toContainText('+2');
    await expect(page.getByRole('region', { name: 'Signature moves' })).toContainText('Удар грому');
    await expect(page.getByRole('region', { name: 'Origin' })).toContainText('Тепер чує місто.');
    expect(errors).toEqual([]);
  });

  test('character-sheets › Sheet layout on desktop', async ({ page, gm, player, baseURL }) => {
    test.skip(onPhone(), 'the desktop layout');
    const campaign = await campaignWith(gm.request, baseURL, player.request);
    const sheet = await createSheet(player.request, baseURL, campaign.id);

    await signIn(page, player.name, `/campaigns/${campaign.id}/sheets/${sheet.id}`);
    await expect(
      page.getByRole('heading', { level: 1, name: sheet.content.heroName }),
    ).toBeVisible();
    const region = (name: string) => boxOf(page.getByRole('region', { name, exact: true }));
    const stats = await region('Stats');
    const reserve = await region('Power reserve');
    const moves = await region('Signature moves');
    const abilities = await region('Abilities');
    const limitations = await region('Limitations');

    expect(inOneRow([stats, reserve])).toBe(true);
    expect(reserve.x).toBeGreaterThanOrEqual(stats.right);
    expect(moves.y).toBeGreaterThanOrEqual(Math.max(stats.bottom, reserve.bottom));
    // Full width: from the left edge of the stats to the right edge of the power reserve, give or
    // take the panels' borders.
    expect(Math.abs(moves.x - stats.x)).toBeLessThan(8);
    expect(Math.abs(moves.right - reserve.right)).toBeLessThan(8);
    expect(abilities.y).toBeGreaterThanOrEqual(moves.bottom);
    expect(inOneRow([abilities, limitations])).toBe(true);
    expect(limitations.x).toBeGreaterThanOrEqual(abilities.right);
  });

  test('character-sheets › Stats stay in one row on a phone', async ({
    page,
    gm,
    player,
    baseURL,
  }) => {
    test.skip(!onPhone(), 'the phone layout');
    const campaign = await campaignWith(gm.request, baseURL, player.request);
    const sheet = await createSheet(player.request, baseURL, campaign.id);

    await page.setViewportSize(SMALL_PHONE);
    await signIn(page, player.name, `/campaigns/${campaign.id}/sheets/${sheet.id}`);
    const tiles = ['Brawler', 'Stuntman', 'Tactician', 'Symbol'].map((name) =>
      page.getByRole('figure', { name }),
    );
    for (const tile of tiles) await expect(tile).toBeVisible();

    const boxes = await Promise.all(tiles.map(boxOf));
    expect(inOneRow(boxes)).toBe(true);
    // Readable: no name is cut off or runs into the next stat.
    for (const tile of tiles) {
      expect(await overflowOf(tile)).toBe(0);
    }
    expect(await sidewaysScroll(page)).toBe(0);
  });

  test('character-sheets › Characters list on a phone', async ({ page, gm, baseURL }) => {
    test.skip(!onPhone(), 'the phone layout');
    const campaign = await campaignWith(gm.request, baseURL);
    const heroName = `Найелектрокардіографічніший ${uniqueHeroName()}`;
    await createSheet(gm.request, baseURL, campaign.id, { heroName });

    await page.setViewportSize(SMALL_PHONE);
    await signIn(page, gm.name, `/campaigns/${campaign.id}`);
    const row = page
      .getByRole('region', { name: 'Characters' })
      .getByRole('listitem')
      .filter({ hasText: heroName });
    const name = row.getByRole('link', { name: heroName });
    await expect(name).toBeVisible();
    await expect(row.getByRole('term')).toHaveText(['Brawler', 'Stuntman', 'Tactician', 'Symbol']);

    const nameBox = await boxOf(name);
    const stats = await Promise.all((await row.getByRole('definition').all()).map(boxOf));
    const reserve = await boxOf(row.getByText(/^Power reserve \d$/));
    expect(stats).toHaveLength(4);
    expect(inOneRow(stats)).toBe(true);
    for (const box of [...stats, reserve]) expect(box.y).toBeGreaterThanOrEqual(nameBox.bottom);
    expect(await sidewaysScroll(page)).toBe(0);
  });
});
