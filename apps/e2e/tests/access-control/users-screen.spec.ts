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

    const card = page.getByRole('article', { name: displayNameOf(player.name) });
    const box = card.getByRole('checkbox', { name: 'Create character sheets' });
    await expect(box).not.toBeChecked();
    await box.click();
    await expect(box).toBeChecked();

    // Stored: the player has it, and the screen still shows it after a reload.
    await expect
      .poll(async () => (await me(player.request)).permissions, { timeout: 35_000 })
      .toEqual(['character.sheet.create']);
    await page.reload();
    await expect(
      page
        .getByRole('article', { name: displayNameOf(player.name) })
        .getByRole('checkbox', { name: 'Create character sheets' }),
    ).toBeChecked();
    expect(errors).toEqual([]);
  });

  test('access-control › Admin is marked on the Users screen', async ({ page }) => {
    await signIn(page, ADMIN, '/admin/users');

    const card = page.getByRole('article', { name: displayNameOf(ADMIN) });
    await expect(card).toContainText('Admin');
    await expect(page.getByRole('checkbox', { name: /manage/i })).toHaveCount(0);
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
    await expect(panel).toContainText('Create character sheets');
    await expect(panel).toContainText('Delete sheets');
    await expect(panel).not.toContainText("Manage users' permissions");
  });

  test('access-control › User without permissions sees none', async ({ page, player }) => {
    await signIn(page, player.name, '/account');

    await expect(page.getByRole('region', { name: 'What you can do' })).toContainText(
      'No special permissions yet.',
    );
  });
});
