import { createContext, useContext } from 'react';
import type { Language } from './language';

export interface LanguageChoice {
  language: Language;
  setLanguage: (language: Language) => void;
}

/** English and fixed outside `AppIntlProvider` (component tests with `TestIntlProvider`). */
export const LanguageContext = createContext<LanguageChoice>({
  language: 'en',
  setLanguage: () => undefined,
});

export function useLanguage(): LanguageChoice {
  return useContext(LanguageContext);
}
