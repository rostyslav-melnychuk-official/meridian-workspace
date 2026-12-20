import type { Permission } from '@meridian/permissions';
import { Outlet } from 'react-router';
import { useSession } from '../shared/hooks/useSession';
import { NotAllowedPage } from './NotAllowedPage';
import { RequireSession } from './RequireSession';
import { RouteLoading } from './RouteLoading';

export interface RequirePermissionProps {
  permission: Permission;
}

/**
 * Route wrapper for screens that need a permission (frontend-architecture §6, ADR-019). Signed-out
 * visitors go to sign-in as with `<RequireSession>`; users without the permission see
 * `NotAllowedPage`. It only hides the screen: the service that owns the data refuses anyway.
 */
export function RequirePermission({ permission }: RequirePermissionProps) {
  const { isLoading, user } = useSession();
  if (isLoading) return <RouteLoading />;
  // Signed out, or the session couldn't be read: RequireSession redirects or offers a retry.
  if (!user) return <RequireSession />;
  if (!user.permissions.includes(permission)) return <NotAllowedPage />;
  return <Outlet />;
}
