import { describe, expect, it } from 'vitest';
import { safeReturnTo } from './return-to.js';

describe('safeReturnTo', () => {
  it.each(['/', '/account', '/sheets/1?tab=history#top'])('keeps the in-app path %s', (path) => {
    expect(safeReturnTo(path)).toBe(path);
  });

  it.each([
    'https://evil.example/',
    '//evil.example/',
    '/\\evil.example',
    '/\t/evil.example',
    'account',
    'javascript:alert(1)',
    '',
    undefined,
    null,
    `/${'a'.repeat(2048)}`,
  ])('authentication › Foreign return target is ignored (%s)', (raw) => {
    expect(safeReturnTo(raw)).toBe('/');
  });
});
