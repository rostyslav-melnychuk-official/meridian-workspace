import type { UserListResponse, UserSummary } from '@meridian/api-schemas';
import {
  ALL_PERMISSIONS,
  isGrantable,
  knownPermissions,
  type Permission,
} from '@meridian/permissions';
import { permissionMessageId, type MessageId } from '../../../shared/i18n';
import { contentLang } from '../../../shared/lib/content-lang';

/** The permission only ADMIN_EMAIL gives; whoever holds it is shown as the admin. */
export const MANAGE_PERMISSIONS: Permission = 'identity.permission.manage';

/** The permissions the Users screen offers a checkbox for, in catalogue order. */
export const GRANTABLE_PERMISSIONS: readonly Permission[] = ALL_PERMISSIONS.filter(isGrantable);

export interface PermissionToggleView {
  permission: Permission;
  labelId: MessageId;
  granted: boolean;
}

export interface UserRowView {
  id: string;
  displayName: string;
  nameLang: string | undefined;
  email: string;
  avatarUrl: string | undefined;
  /** Holds `identity.permission.manage`, which only the ADMIN_EMAIL setting gives. */
  managesPermissions: boolean;
  permissions: PermissionToggleView[];
}

export interface PermissionChange {
  userId: string;
  permission: Permission;
  granted: boolean;
}

/** One user → their row: a checkbox per grantable permission. */
export function toUserRow(user: UserSummary): UserRowView {
  const held = new Set(knownPermissions(user.permissions));
  return {
    id: user.id,
    displayName: user.displayName,
    nameLang: contentLang(user.displayName),
    email: user.email,
    avatarUrl: user.avatarUrl,
    managesPermissions: held.has(MANAGE_PERMISSIONS),
    permissions: GRANTABLE_PERMISSIONS.map((permission) => ({
      permission,
      labelId: permissionMessageId(permission),
      granted: held.has(permission),
    })),
  };
}

/** The list as it will be after `change`, for the optimistic update. */
export function applyChange(
  list: UserListResponse | undefined,
  { userId, permission, granted }: PermissionChange,
): UserListResponse | undefined {
  if (!list) return list;
  return {
    users: list.users.map((user) => {
      if (user.id !== userId) return user;
      const held = new Set(user.permissions);
      if (granted) held.add(permission);
      else held.delete(permission);
      return { ...user, permissions: knownPermissions(held) };
    }),
  };
}
