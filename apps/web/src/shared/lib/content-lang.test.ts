import { describe, expect, it } from 'vitest';
import { contentLang } from './content-lang';

describe('contentLang', () => {
  it('localization › Ukrainian content in the English app', () => {
    expect(contentLang('Нові герої')).toBe('uk');
    expect(contentLang('Agent Їжак')).toBe('uk');
  });

  it('localization › English content in the Ukrainian app', () => {
    expect(contentLang('Sketch')).toBe('en');
    expect(contentLang('Ada Lovelace')).toBe('en');
  });

  it('marks nothing when there are no Latin or Cyrillic letters', () => {
    expect(contentLang('')).toBeUndefined();
    expect(contentLang('42 !?')).toBeUndefined();
  });
});
