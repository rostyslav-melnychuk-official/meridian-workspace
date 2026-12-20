import type { Permission } from '@meridian/permissions';
import { useSession } from './useSession';

/**
 * Whether the signed-in user holds `permission` (ADR-019). Only for hiding actions and gating
 * screens: the service that owns the data decides.
 */
export function useCan(permission: Permission): boolean {
  return useSession().user?.permissions.includes(permission) ?? false;
}
