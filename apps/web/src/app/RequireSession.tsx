import { Banner, Button, Panel } from '@meridian/ui';
import { FormattedMessage } from 'react-intl';
import { Navigate, Outlet, useLocation } from 'react-router';
import { useSession } from '../shared/hooks/useSession';
import { appPaths } from '../shared/lib/app-paths';
import { RouteLoading } from './RouteLoading';

/**
 * Route wrapper for screens that need sign-in (frontend-architecture §6). Signed-out visitors go
 * to the sign-in screen, which brings them back here afterwards.
 */
export function RequireSession() {
  const { isLoading, user, errorMessageId, onRetry } = useSession();
  const location = useLocation();

  if (isLoading) return <RouteLoading />;
  if (user) return <Outlet />;
  if (errorMessageId) {
    return (
      <div className="flex flex-col gap-6">
        <Banner as="h1" size="lg" className="self-start">
          <FormattedMessage id="routeError.title" />
        </Banner>
        <Panel edge="torn" className="space-y-4">
          <p role="alert">
            <FormattedMessage id={errorMessageId} />
          </p>
          <Button variant="paper" onClick={onRetry}>
            <FormattedMessage id="common.retry" />
          </Button>
        </Panel>
      </div>
    );
  }
  return <Navigate to={appPaths.signIn(location.pathname + location.search)} replace />;
}
