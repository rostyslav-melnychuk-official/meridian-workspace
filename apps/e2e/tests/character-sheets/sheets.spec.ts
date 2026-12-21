import { devices } from '@playwright/test';
import { displayNameOf, signIn } from '../../fixtures/auth.js';
import { expect, test } from '../../fixtures/access.js';
import { collectPageErrors } from '../../fixtures/page-errors.js';
import { campaignWith, createSheet, uniqueHeroName } from '../../fixtures/sheets.js';

const onPhone = () => test.info().project.use.isMobile === true;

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
    await playerPage.getByRole('radio', { name: /Even if it breaks me!/ }).click();
    await expect(playerPage.getByRole('radio', { checked: true })).toContainText('3');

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
});
