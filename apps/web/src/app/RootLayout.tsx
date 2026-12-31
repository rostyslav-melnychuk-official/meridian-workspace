import { Banner, Doodle, Toaster } from '@meridian/ui';
import { FormattedMessage, useIntl } from 'react-intl';
import { Link, Outlet } from 'react-router';
import { AccountMenuContainer } from '../features/auth/containers/AccountMenuContainer';
import { LanguageSwitchContainer } from './LanguageSwitchContainer';

/** The page frame around every screen: masthead with the language switch and account menu, main content, toasts. */
export function RootLayout() {
  const intl = useIntl();
  return (
    <div className="mx-auto flex min-h-dvh w-full max-w-5xl flex-col px-4 pb-10 sm:px-6">
      <a
        href="#main"
        className="sr-only focus:not-sr-only focus:absolute focus:top-2 focus:left-2 focus:z-50 focus:bg-paper focus:p-3 focus:text-ink"
      >
        <FormattedMessage id="app.skipToContent" />
      </a>
      <header className="relative flex flex-wrap items-center gap-x-3 gap-y-2 py-5">
        <Link to="/" className="rounded-scrap focus-visible:focus-ring">
          <Banner as="p" size="md" tilt="left">
            <FormattedMessage id="app.name" />
          </Banner>
        </Link>
        <span className="hidden font-hand text-2xl text-paper sm:inline">
          <FormattedMessage id="app.tagline" />
        </span>
        <Doodle shape="star" className="hidden size-8 text-hero-yellow sm:block" />
        <div className="ml-auto flex min-w-0 items-center justify-end gap-3">
          <LanguageSwitchContainer />
          <AccountMenuContainer />
        </div>
      </header>
      <main id="main" tabIndex={-1} className="flex-1 focus:outline-none">
        <Outlet />
      </main>
      <Toaster label={intl.formatMessage({ id: 'app.notifications' })} />
    </div>
  );
}
