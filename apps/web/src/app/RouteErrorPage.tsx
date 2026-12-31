import { Banner, Button, Panel } from '@meridian/ui';
import { useEffect } from 'react';
import { FormattedMessage } from 'react-intl';
import { Link, useRouteError } from 'react-router';
import { LanguageSwitchContainer } from './LanguageSwitchContainer';

/** Shown when a screen throws while rendering or loading (the router's error boundary). */
export function RouteErrorPage() {
  const error = useRouteError();
  useEffect(() => {
    console.error('Route error', error);
  }, [error]);

  return (
    <div className="mx-auto flex min-h-dvh max-w-xl flex-col justify-center gap-6 p-4">
      {/* This screen replaces the page frame, so it carries the switch itself. */}
      <div className="self-end">
        <LanguageSwitchContainer />
      </div>
      <Banner as="h1" size="lg" className="self-start">
        <FormattedMessage id="routeError.title" />
      </Banner>
      <Panel edge="torn" className="space-y-4">
        <p>
          <FormattedMessage id="routeError.message" />
        </p>
        <Button asChild variant="paper">
          <Link to="/" reloadDocument>
            <FormattedMessage id="routeError.home" />
          </Link>
        </Button>
      </Panel>
    </div>
  );
}
