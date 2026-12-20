import type { Permission } from '@meridian/permissions';
import type { PermissionGrant } from '../../domain/permission-grant.js';

/**
 * Users' permission grants (ADR-019). Adapters drop stored names that are no longer in the
 * catalogue when reading.
 */
export abstract class PermissionGrantRepository {
  abstract listForUser(userId: string): Promise<PermissionGrant[]>;

  /** Grants of each of `userIds`; a user without grants maps to an empty list. */
  abstract listForUsers(userIds: readonly string[]): Promise<Map<string, PermissionGrant[]>>;

  /** Stores the grants. A user–permission pair that exists is kept as it was. */
  abstract add(grants: readonly PermissionGrant[]): Promise<void>;

  /** Removes one grant; nothing happens if the user doesn't hold it. */
  abstract remove(userId: string, permission: Permission): Promise<void>;

  /**
   * Removes `permission` from every user except `keepUserId` (from everyone when null). Returns
   * how many grants were removed.
   */
  abstract removeFromAllExcept(permission: Permission, keepUserId: string | null): Promise<number>;
}
