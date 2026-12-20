import type { ReactNode } from 'react';
import { IntlProvider } from 'react-intl';
import { messages } from './messages';

export const APP_LOCALE = 'en';

/** UI texts in English (ADR-006). Vault and player content never goes through here. */
export function AppIntlProvider({ children }: { children: ReactNode }) {
  return (
    <IntlProvider locale={APP_LOCALE} defaultLocale={APP_LOCALE} messages={messages}>
      {children}
    </IntlProvider>
  );
}
