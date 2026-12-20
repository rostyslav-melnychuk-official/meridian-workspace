import { expect, test } from '@playwright/test';
import { displayNameOf, emailOf, signIn, signInPath, uniqueUser } from '../../fixtures/auth.js';
import { collectPageErrors } from '../../fixtures/page-errors.js';

test.describe('authentication', () => {
  test('authentication › Visitor signs in with Google @smoke', async ({ page }) => {
    const errors = collectPageErrors(page);

    await page.goto('/');
    await page.getByRole('link', { name: 'Sign in' }).click();
    await expect(page).toHaveURL(/\/sign-in/);
    // The fake provider signs in player1 when the sign-in names nobody, like a one-click Google.
    await page.getByRole('button', { name: 'Sign in with Google' }).click();

    await expect(page).toHaveURL(/\/$/);
    await expect(page.getByRole('button', { name: 'Player1' })).toBeVisible();
    expect(errors).toEqual([]);
  });

  test('authentication › Signed-out visitor sees the sign-in option', async ({ page }) => {
    await page.goto('/');

    await expect(page.getByRole('link', { name: 'Sign in' })).toBeVisible();
  });

  test('authentication › Signed-in user opens the Account page', async ({ page }) => {
    const user = uniqueUser();
    await signIn(page, user);

    await page.getByRole('button', { name: displayNameOf(user) }).click();
    await page.getByRole('menuitem', { name: 'Account' }).click();

    await expect(page).toHaveURL(/\/account$/);
    await expect(page.getByRole('heading', { level: 1, name: 'Account' })).toBeVisible();
    const details = page.getByRole('region', { name: 'Your details' });
    await expect(details).toContainText(displayNameOf(user));
    await expect(details).toContainText(emailOf(user));
  });

  test('authentication › Deep link survives sign-in', async ({ page }) => {
    await page.goto('/account');
    await expect(page).toHaveURL(/\/sign-in\?returnTo=%2Faccount$/);

    // What the "Sign in with Google" button does, as a named test user.
    await page.goto(signInPath(uniqueUser(), '/account'));

    await expect(page).toHaveURL(/\/account$/);
    await expect(page.getByRole('heading', { level: 1, name: 'Account' })).toBeVisible();
  });

  for (const target of ['https://evil.example/', '//evil.example/']) {
    test(`authentication › Foreign return target is ignored (${target})`, async ({ page }) => {
      await page.goto(signInPath(uniqueUser(), target));

      await expect(page).toHaveURL(/^http:\/\/localhost:\d+\/$/);
    });
  }

  test('authentication › Google account without a verified email is refused', async ({ page }) => {
    await page.goto(signInPath(uniqueUser('unverified')));

    await expect(page).toHaveURL(/\/sign-in\?error=EMAIL_NOT_VERIFIED$/);
    await expect(page.getByRole('alert')).toContainText('email isn’t verified');
    await expect(page.getByRole('link', { name: 'Sign in' })).toBeVisible();
  });

  test('authentication › User signs out', async ({ page }) => {
    const user = uniqueUser();
    await signIn(page, user, '/account');
    await expect(page.getByRole('heading', { level: 1, name: 'Account' })).toBeVisible();

    await page.getByRole('button', { name: displayNameOf(user) }).click();
    await page.getByRole('menuitem', { name: 'Sign out' }).click();

    await expect(page).toHaveURL(/\/$/);
    await expect(page.getByRole('link', { name: 'Sign in' })).toBeVisible();
    // The session is gone on the server too, not only in the page.
    await page.goto('/account');
    await expect(page).toHaveURL(/\/sign-in\?returnTo=%2Faccount$/);
  });
});
