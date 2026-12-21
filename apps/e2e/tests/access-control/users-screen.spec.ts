import { displayNameOf, signIn } from '../../fixtures/auth.js';
import { ADMIN, expect, me, test } from '../../fixtures/access.js';
import { collectPageErrors } from '../../fixtures/page-errors.js';

test.describe('access-control', () => {
  test('access-control › Admin grants a permission on the Users screen @smoke', async ({
    page,
    player,
  }) => {
    const errors = collectPageErrors(page);
    await signIn(page, ADMIN);

    await page.getByRole('button', { name: displayNameOf(ADMIN) }).click();
    await page.getByRole('menuitem', { name: 'Users' }).click();
    await expect(page).toHaveURL(/\/admin\/users$/);

    const row = page.getByRole('row', { name: new RegExp(displayNameOf(player.name)) });
    await expect(row).toContainText('None');
    await row.getByRole('button', { name: `Permissions of ${displayNameOf(player.name)}` }).click();
    const item = page.getByRole('menuitemcheckbox', {
      name: 'Create campaigns, becoming their GM',
    });
    await expect(item).toHaveAttribute('aria-checked', 'false');
    await item.click();
    await expect(item).toHaveAttribute('aria-checked', 'true');
    await page.keyboard.press('Escape');
    await expect(row).toContainText('Create campaigns, becoming their GM');

    // Stored: the player has it, and the screen still shows it after a reload.
    await expect
      .poll(async () => (await me(player.request)).permissions, { timeout: 35_000 })
      .toEqual(['game.campaign.create']);
    await page.reload();
    await expect(
      page.getByRole('row', { name: new RegExp(displayNameOf(player.name)) }),
    ).toContainText('Create campaigns, becoming their GM');
    expect(errors).toEqual([]);
  });

  test('access-control › Admin is marked on the Users screen', async ({ page }) => {
    await signIn(page, ADMIN, '/admin/users');

    const row = page.getByRole('row', { name: new RegExp(`^${displayNameOf(ADMIN)} `) });
    await expect(row).toContainText('Admin');
    await row.getByRole('button', { name: `Permissions of ${displayNameOf(ADMIN)}` }).click();
    await expect(page.getByRole('menuitemcheckbox')).toHaveCount(2);
    await expect(page.getByRole('menuitemcheckbox', { name: /manage/i })).toHaveCount(0);
  });

  test('access-control › Non-admin cannot open the Users screen', async ({ page, gm }) => {
    await signIn(page, gm.name, '/admin/users');

    await expect(page.getByRole('heading', { level: 1, name: 'Not for you' })).toBeVisible();
    await page.getByRole('button', { name: displayNameOf(gm.name) }).click();
    await expect(page.getByRole('menuitem', { name: 'Account' })).toBeVisible();
    await expect(page.getByRole('menuitem', { name: 'Users' })).toHaveCount(0);
  });

  test('access-control › User sees their permissions on the Account page', async ({ page, gm }) => {
    await signIn(page, gm.name, '/account');

    const panel = page.getByRole('region', { name: 'What you can do' });
    await expect(panel).toContainText('Create campaigns, becoming their GM');
    await expect(panel).not.toContainText("Manage users' permissions");
  });

  test('access-control › User without permissions sees none', async ({ page, player }) => {
    await signIn(page, player.name, '/account');

    await expect(page.getByRole('region', { name: 'What you can do' })).toContainText(
      'No special permissions yet.',
    );
  });
});
