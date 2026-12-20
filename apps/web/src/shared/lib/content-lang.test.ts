import { describe, expect, it } from 'vitest';
import { contentLang } from './content-lang';

describe('contentLang', () => {
  it('marks Cyrillic text as Ukrainian', () => {
    expect(contentLang('Чемпіон Сили')).toBe('uk');
    expect(contentLang('Agent Їжак')).toBe('uk');
  });

  it('leaves other text in the page language', () => {
    expect(contentLang('Ada Lovelace')).toBeUndefined();
    expect(contentLang('')).toBeUndefined();
  });
});
