const CYRILLIC = /\p{Script=Cyrillic}/u;

/**
 * The `lang` for player-written content (frontend-ui-kit): `uk` when it is written in Cyrillic,
 * otherwise `undefined`, so the page language applies.
 */
export function contentLang(text: string): 'uk' | undefined {
  return CYRILLIC.test(text) ? 'uk' : undefined;
}
