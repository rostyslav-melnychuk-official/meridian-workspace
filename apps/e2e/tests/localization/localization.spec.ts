import type { Page } from '@playwright/test';
import { displayNameOf, signIn, uniqueUser } from '../../fixtures/auth.js';
import { expect, test } from '../../fixtures/access.js';
import { collectPageErrors } from '../../fixtures/page-errors.js';
import { assignSheet, campaignWith, createSheet, uniqueHeroName } from '../../fixtures/sheets.js';

const onPhone = () => test.info().project.use.isMobile === true;

/** The narrowest phone the app is designed for (frontend-ui-kit). */
const SMALL_PHONE = { width: 360, height: 640 };

/** How far (px) the page runs past the window's width; 0 when it fits. */
const sidewaysScroll = (page: Page): Promise<number> =>
  page.evaluate('document.documentElement.scrollWidth - document.documentElement.clientWidth');

const pageHeading = (page: Page, name: string) => page.getByRole('heading', { level: 1, name });

test.describe('localization', () => {
  test.use({ locale: 'uk-UA' });

  test('localization › Ukrainian browser', async ({ page }) => {
    const errors = collectPageErrors(page);

    await page.goto('/');

    await expect(pageHeading(page, 'Штаб Реєстру героїв')).toBeVisible();
    await expect(page.locator('html')).toHaveAttribute('lang', 'uk');
    await expect(page.getByRole('button', { name: 'English' })).toBeVisible();
    expect(errors).toEqual([]);
  });

  test.describe('with an English browser', () => {
    test.use({ locale: 'en-US' });

    test('localization › Choice survives a reload and sign-out', async ({ page }) => {
      const user = uniqueUser();
      await signIn(page, user, '/account');
      await expect(pageHeading(page, 'Account')).toBeVisible();

      await page.getByRole('button', { name: 'Українська' }).click();
      await expect(pageHeading(page, 'Обліковий запис')).toBeVisible();
      await page.reload();
      await expect(pageHeading(page, 'Обліковий запис')).toBeVisible();

      await page.getByRole('button', { name: displayNameOf(user) }).click();
      await page.getByRole('menuitem', { name: 'Вийти' }).click();
      await expect(page.getByRole('link', { name: 'Увійти' })).toBeVisible();
      await page.reload();

      await expect(pageHeading(page, 'Штаб Реєстру героїв')).toBeVisible();
    });
  });

  test('localization › Screen in Ukrainian', async ({ page, gm, player, baseURL }) => {
    const errors = collectPageErrors(page);
    const campaign = await campaignWith(gm.request, baseURL, player.request);
    const sheet = await createSheet(gm.request, baseURL, campaign.id);
    await assignSheet(gm.request, baseURL, sheet.id, player.id);

    await signIn(page, player.name, `/campaigns/${campaign.id}/sheets/${sheet.id}`);

    await expect(pageHeading(page, sheet.content.heroName)).toHaveAttribute('lang', 'uk');
    for (const stat of ['Таран', 'Трюкач', 'Тактик', 'Символ']) {
      await expect(page.getByRole('figure', { name: stat })).toBeVisible();
    }
    await expect(page.getByRole('region', { name: 'Резерв сили' })).toContainText('Свіжі сили');
    await page.getByRole('button', { name: 'Змінити', exact: true }).click();
    const popUp = page.getByRole('dialog', { name: 'Змінити резерв сили' });
    await popUp.getByRole('radio', { name: /Навіть якщо це мене зламає!/ }).click();
    await popUp.getByRole('button', { name: 'Зберегти рівень' }).click();
    await expect(popUp).toBeHidden();
    await expect(page.getByRole('region', { name: 'Резерв сили' })).toContainText(
      'Ціна не має значення, поки люди в безпеці.',
    );
    await expect(page.getByRole('button', { name: 'Редагувати аркуш' })).toBeVisible();
    expect(errors).toEqual([]);
  });

  test('localization › Ukrainian on a phone', async ({ page, gm, player, baseURL }) => {
    test.skip(!onPhone(), 'the scenario is about a phone');
    await page.setViewportSize(SMALL_PHONE);
    const campaign = await campaignWith(gm.request, baseURL, player.request);
    const hero = uniqueHeroName();
    const sheet = await createSheet(gm.request, baseURL, campaign.id, { heroName: hero });

    // Header and campaign screen.
    await signIn(page, gm.name, `/campaigns/${campaign.id}`);
    await expect(pageHeading(page, campaign.name)).toBeVisible();
    for (const control of [
      page.getByRole('button', { name: 'English' }),
      page.getByRole('link', { name: 'Кампанії', exact: true }),
      page.getByRole('button', { name: displayNameOf(gm.name) }),
      page.getByRole('button', { name: 'Перейменувати' }),
      page.getByRole('button', { name: 'Копіювати' }),
      page.getByRole('button', { name: 'Нове посилання' }),
      page.getByRole('button', { name: 'Новий персонаж' }),
      page.getByRole('button', { name: `Дії: ${hero}` }),
    ]) {
      // Fails when the control is covered or off the screen.
      await control.click({ trial: true });
    }
    expect(await sidewaysScroll(page)).toBe(0);

    // The sheet, read and edited.
    await page.goto(`/campaigns/${campaign.id}/sheets/${sheet.id}`);
    await expect(pageHeading(page, hero)).toBeVisible();
    await page.getByRole('button', { name: 'Змінити', exact: true }).click({ trial: true });
    expect(await sidewaysScroll(page)).toBe(0);
    await page.getByRole('button', { name: 'Редагувати аркуш' }).click();
    await page.getByRole('button', { name: 'Зберегти аркуш' }).click({ trial: true });
    await page.getByRole('button', { name: 'Скасувати' }).click({ trial: true });
    expect(await sidewaysScroll(page)).toBe(0);
  });
});
