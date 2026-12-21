import { displayNameOf, signIn, signInPath } from '../../fixtures/auth.js';
import { expect, test } from '../../fixtures/access.js';
import { createCampaign, uniqueCampaignName } from '../../fixtures/campaigns.js';
import { collectPageErrors } from '../../fixtures/page-errors.js';

test.describe('campaigns', () => {
  test('campaigns › GM invites a player from a phone @smoke', async ({
    browser,
    page,
    gm,
    player,
    baseURL,
  }) => {
    test.skip(!test.info().project.use.isMobile, 'a table flow: phones only');
    const errors = collectPageErrors(page);
    const name = uniqueCampaignName();

    // The GM creates the campaign on the Campaigns screen and copies the invite link.
    await signIn(page, gm.name, '/campaigns');
    await page.getByRole('button', { name: 'New campaign' }).click();
    await page.getByLabel('Campaign name').fill(name);
    await page.getByRole('button', { name: 'Create campaign' }).click();
    await expect(page.getByRole('heading', { level: 1, name })).toBeVisible();
    const link = await page.getByRole('textbox', { name: 'Invite link' }).inputValue();
    expect(link).toMatch(new RegExp(`^${baseURL ?? ''}/join/[A-Za-z0-9_-]{22}$`));

    // The player opens it on their own phone and joins.
    const playerContext = await browser.newContext({ ...test.info().project.use });
    const playerPage = await playerContext.newPage();
    const playerErrors = collectPageErrors(playerPage);
    await signIn(playerPage, player.name, new URL(link).pathname);
    await expect(playerPage.getByRole('heading', { name })).toBeVisible();
    await expect(playerPage.getByText(`GM: ${displayNameOf(gm.name)}`)).toBeVisible();
    await playerPage.getByRole('button', { name: 'Join campaign' }).click();
    await expect(playerPage.getByRole('heading', { level: 1, name })).toBeVisible();
    await expect(playerPage.getByRole('button', { name: 'Leave campaign' })).toBeVisible();
    await expect(playerPage.getByRole('textbox', { name: 'Invite link' })).toHaveCount(0);

    // The GM sees them after reloading.
    await page.reload();
    await expect(page.getByRole('region', { name: 'Members' })).toContainText(
      displayNameOf(player.name),
    );
    expect(errors).toEqual([]);
    expect(playerErrors).toEqual([]);
    await playerContext.close();
  });

  test('campaigns › Signed-out user signs in from the invite link', async ({
    page,
    gm,
    player,
    baseURL,
  }) => {
    const campaign = await createCampaign(gm.request, baseURL);
    const joinPath = `/join/${campaign.inviteCode ?? ''}`;

    await page.goto(joinPath);
    await expect(page).toHaveURL(/\/sign-in\?returnTo=/);
    // The sign-in button carries the return target; the fake provider signs `player` in.
    await page.goto(signInPath(player.name, joinPath));

    await expect(page).toHaveURL(new RegExp(`${joinPath}$`));
    await expect(page.getByRole('heading', { name: campaign.name })).toBeVisible();
    await expect(page.getByRole('button', { name: 'Join campaign' })).toBeVisible();
  });
});
