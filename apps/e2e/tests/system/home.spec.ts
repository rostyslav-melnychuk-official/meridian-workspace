import { expect, test } from '@playwright/test';

test.describe('walking skeleton', () => {
  test('the web app loads and shows the answer from /api/ping @smoke', async ({ page }) => {
    const errors: string[] = [];
    page.on('pageerror', (error) => errors.push(error.message));
    page.on('console', (message) => {
      if (message.type() === 'error') errors.push(message.text());
    });

    await page.goto('/');

    await expect(page.getByRole('heading', { level: 1, name: 'Hero Registry HQ' })).toBeVisible();
    const signal = page.getByRole('region', { name: 'Signal check' });
    await expect(signal).toContainText('Headquarters answered: “pong”');
    // Content Security Policy violations and runtime errors show up here.
    expect(errors).toEqual([]);
  });

  test('a deep link is served by the app, which shows its not-found page', async ({ page }) => {
    const res = await page.goto('/no/such/page');

    expect(res?.status()).toBe(200);
    await expect(page.getByRole('heading', { level: 1, name: 'Lost in the city' })).toBeVisible();
  });
});
