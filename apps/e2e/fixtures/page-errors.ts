import type { Page } from '@playwright/test';

/**
 * Runtime errors and console errors of a page, filled as it runs: Content Security Policy
 * violations from edge and uncaught errors show up here. The one expected error is left out: a
 * signed-out visitor's `GET /api/me` answers 401 (that is how the app learns it is signed out),
 * and browsers log every failed request.
 */
export function collectPageErrors(page: Page): string[] {
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  page.on('console', (message) => {
    if (message.type() !== 'error') return;
    const signedOutSessionCheck =
      new URL(message.location().url || 'about:blank', 'http://x').pathname === '/api/me' &&
      message.text().includes('401');
    if (!signedOutSessionCheck) errors.push(`${message.text()} (${message.location().url})`);
  });
  return errors;
}
