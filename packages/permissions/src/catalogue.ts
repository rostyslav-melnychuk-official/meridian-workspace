/** What the catalogue says about one permission. */
export interface PermissionInfo {
  /** The bounded context that enforces it: the first segment of its name. */
  readonly domain: string;
  /** Shown to admins as written (English data, not a message ID). */
  readonly description: string;
  /**
   * Whether the app may grant and revoke it. `false` means only `identity`'s admin setup gives it
   * (from `ADMIN_EMAIL`) and only `identity`'s startup takes it away.
   */
  readonly grantable: boolean;
}

/**
 * Every permission, declared once (ADR-019). Names are `<domain>.<resource>.<action>`; each grants
 * its action on every resource of that type. A change that adds one also adds it to the
 * access-control spec's catalogue. Never rename or remove a granted permission: deprecate it and
 * migrate the grants first.
 */
export const PERMISSIONS = {
  'identity.permission.manage': {
    domain: 'identity',
    description: "Manage users' permissions",
    grantable: false,
  },
  'game.campaign.create': {
    domain: 'game',
    description: 'Create campaigns, becoming their GM',
    grantable: true,
  },
  'character.sheet.create': {
    domain: 'character',
    description: 'Create character sheets',
    grantable: true,
  },
  'character.sheet.assign': {
    domain: 'character',
    description: 'Assign sheets to players and unassign them',
    grantable: true,
  },
  'character.sheet.update': {
    domain: 'character',
    description: 'Edit any sheet, assigned or not',
    grantable: true,
  },
  'character.sheet.delete': {
    domain: 'character',
    description: 'Delete sheets',
    grantable: true,
  },
  'activity.history.read': {
    domain: 'activity',
    description: 'Read the change history of any sheet',
    grantable: true,
  },
} as const satisfies Record<string, PermissionInfo>;

/** A permission name. A misspelt name fails to compile. */
export type Permission = keyof typeof PERMISSIONS;

/** Every permission, in catalogue order. */
export const ALL_PERMISSIONS: readonly Permission[] = Object.keys(PERMISSIONS) as Permission[];

/** Whether `name` is in the catalogue. Readers drop names that aren't instead of failing. */
export function isPermission(name: string): name is Permission {
  return Object.hasOwn(PERMISSIONS, name);
}

/** Whether the app may grant and revoke `permission`. */
export function isGrantable(permission: Permission): boolean {
  return PERMISSIONS[permission].grantable;
}

/** Keeps the known names of `names`, once each, in catalogue order. */
export function knownPermissions(names: Iterable<string>): Permission[] {
  const given = new Set(names);
  return ALL_PERMISSIONS.filter((p) => given.has(p));
}
