import { isGrantable, isPermission, type Permission } from '@meridian/permissions';
import type { Actor } from '@meridian/service-kit';
import {
  PermissionNotGrantableError,
  UnknownPermissionError,
  UserNotFoundError,
} from '../../domain/errors.js';
import type { PermissionGrantRepository } from '../ports/permission-grant.repository.js';
import type { UserRepository } from '../ports/user.repository.js';
import { requireManager } from './require-manager.js';

export interface ChangePermissionInput {
  actor: Actor;
  userId: string;
  /** As the caller sent it; checked against the catalogue here. */
  permission: string;
}

/**
 * The checks shared by granting and revoking, in order: the caller may manage permissions (so
 * nothing else leaks to others), the name is a grantable catalogue permission, the user exists.
 */
export async function checkPermissionChange(
  { actor, userId, permission }: ChangePermissionInput,
  users: UserRepository,
  grants: PermissionGrantRepository,
): Promise<Permission> {
  await requireManager(actor, grants);
  if (!isPermission(permission)) throw new UnknownPermissionError(permission);
  if (!isGrantable(permission)) throw new PermissionNotGrantableError(permission);
  if (!(await users.findById(userId))) throw new UserNotFoundError();
  return permission;
}
