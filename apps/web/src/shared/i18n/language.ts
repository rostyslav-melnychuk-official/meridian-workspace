/** The languages the app is shown in (localization spec). */
export const LANGUAGES = ['en', 'uk'] as const;

export type Language = (typeof LANGUAGES)[number];

export const LANGUAGE_STORAGE_KEY = 'meridian.language';

function isLanguage(value: string | null): value is Language {
  return (LANGUAGES as readonly (string | null)[]).includes(value);
}

/**
 * The language to show: the one chosen on this device, else the first of the browser's preferred
 * languages the app has (regional variants count), else English.
 */
export function resolveLanguage(stored: string | null, preferred: readonly string[]): Language {
  if (isLanguage(stored)) return stored;
  for (const tag of preferred) {
    const primary = tag.split('-')[0]?.toLowerCase() ?? null;
    if (isLanguage(primary)) return primary;
  }
  return 'en';
}

/** The choice made on this device; null when there is none or the browser blocks storage. */
export function readStoredLanguage(): string | null {
  try {
    return window.localStorage.getItem(LANGUAGE_STORAGE_KEY);
  } catch {
    return null;
  }
}

/** Remembers the choice. If the browser blocks storage, it lasts as long as the page. */
export function storeLanguage(language: Language): void {
  try {
    window.localStorage.setItem(LANGUAGE_STORAGE_KEY, language);
  } catch {
    // Nothing to do: the provider still holds the choice.
  }
}
