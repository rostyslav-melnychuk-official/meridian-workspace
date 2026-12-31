import type { ReactNode } from 'react';
import { IntlProvider } from 'react-intl';
import { catalogues, type Language } from '../shared/i18n';

/** The real catalogue (English unless asked), in UTC, so tests and snapshots show real texts. */
export function TestIntlProvider({
  children,
  language = 'en',
}: {
  children: ReactNode;
  language?: Language;
}) {
  return (
    <IntlProvider
      locale={language}
      messages={catalogues[language]}
      timeZone="UTC"
      onError={failOnMissingMessage}
    >
      {children}
    </IntlProvider>
  );
}

function failOnMissingMessage(error: Error): void {
  throw error;
}
