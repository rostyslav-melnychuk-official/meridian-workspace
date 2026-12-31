import { useLayoutEffect, useMemo, useState, type ReactNode } from 'react';
import { IntlProvider } from 'react-intl';
import { readStoredLanguage, resolveLanguage, storeLanguage, type Language } from './language';
import { LanguageContext } from './language-context';
import { catalogues } from './messages';

/**
 * UI texts in the chosen language (ADR-006). Vault and player content never goes through here.
 * The provider isn't keyed by language, so switching re-renders without remounting and forms keep
 * their input.
 */
export function AppIntlProvider({ children }: { children: ReactNode }) {
  const [language, setState] = useState(() =>
    resolveLanguage(readStoredLanguage(), navigator.languages),
  );
  const choice = useMemo(
    () => ({
      language,
      setLanguage: (next: Language) => {
        storeLanguage(next);
        setState(next);
      },
    }),
    [language],
  );
  useLayoutEffect(() => {
    document.documentElement.lang = language;
  }, [language]);
  return (
    <LanguageContext value={choice}>
      <IntlProvider locale={language} defaultLocale="en" messages={catalogues[language]}>
        {children}
      </IntlProvider>
    </LanguageContext>
  );
}
