import { ALL_PERMISSIONS, type Permission } from '@meridian/permissions';

/** One permission held by one user (ADR-019): the only thing access is made of. */
export interface PermissionGrant {
  readonly userId: string;
  readonly permission: Permission;
  /** Who granted it; null when the system did (admin setup). */
  readonly grantedBy: string | null;
  readonly grantedAt: Date;
}

/** The permission that lets a user list users and grant or revoke; only admin setup gives it. */
export const MANAGE_PERMISSIONS: Permission = 'identity.permission.manage';

/** The names of `grants`, once each, in catalogue order. */
export function permissionsOf(grants: Iterable<PermissionGrant>): Permission[] {
  const held = new Set([...grants].map((g) => g.permission));
  return ALL_PERMISSIONS.filter((p) => held.has(p));
}

/**
 * Admin setup: the grants that give the admin every catalogue permission they don't hold yet,
 * granted by the system.
 */
export function missingAdminGrants(
  userId: string,
  held: Iterable<Permission>,
  now: Date,
): PermissionGrant[] {
  const has = new Set(held);
  return ALL_PERMISSIONS.filter((p) => !has.has(p)).map((permission) => ({
    userId,
    permission,
    grantedBy: null,
    grantedAt: now,
  }));
}
