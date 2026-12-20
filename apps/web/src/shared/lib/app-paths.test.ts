import { describe, expect, it } from 'vitest';
import { appPaths, safeReturnTo } from './app-paths';

describe('appPaths.signIn', () => {
  it('carries the return target, encoded', () => {
    expect(appPaths.signIn('/account?tab=a&b=1')).toBe(
      '/sign-in?returnTo=%2Faccount%3Ftab%3Da%26b%3D1',
    );
    expect(appPaths.signIn()).toBe('/sign-in');
  });
});

describe('safeReturnTo', () => {
  it('keeps paths inside the app', () => {
    expect(safeReturnTo('/account')).toBe('/account');
    expect(safeReturnTo('/sheets/1?tab=history#top')).toBe('/sheets/1?tab=history#top');
  });

  it.each([
    null,
    undefined,
    '',
    'account',
    'https://evil.example/',
    '//evil.example/',
    '/\\evil.example',
    '/account\n',
    '/sign-in',
    '/sign-in?returnTo=%2Faccount',
  ])('falls back to the start page for %j', (value) => {
    expect(safeReturnTo(value)).toBe('/');
  });
});
