import type { ReactNode } from 'react';
import { IntlProvider } from 'react-intl';
import { messages } from '../shared/i18n';

/** The real English catalogue, in UTC, so snapshots and assertions show real texts. */
export function TestIntlProvider({ children }: { children: ReactNode }) {
  return (
    <IntlProvider locale="en" messages={messages} timeZone="UTC" onError={failOnMissingMessage}>
      {children}
    </IntlProvider>
  );
}

function failOnMissingMessage(error: Error): void {
  throw error;
}
