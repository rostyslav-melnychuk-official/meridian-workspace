const CYRILLIC = /\p{Script=Cyrillic}/u;
const LATIN = /\p{Script=Latin}/u;

/**
 * The `lang` for player-written content (frontend-ui-kit), by its script rather than the app's
 * language: `uk` for Cyrillic, `en` for Latin, `undefined` when there is neither.
 */
export function contentLang(text: string): 'uk' | 'en' | undefined {
  if (CYRILLIC.test(text)) return 'uk';
  return LATIN.test(text) ? 'en' : undefined;
}
