import { knownPermissions, type Permission } from '@meridian/permissions';
import { DomainError } from '../errors/domain-error.js';

/** gRPC metadata the gateway sets on every call made for a user (ADR-019). */
export const USER_ID_METADATA_KEY = 'x-user-id';
/** Comma-separated permission names. */
export const USER_PERMISSIONS_METADATA_KEY = 'x-user-permissions';

/** The caller lacks one permission. 403 `PERMISSION_REQUIRED`, naming the permission. */
export class PermissionRequiredError extends DomainError {
  constructor(readonly permission: Permission) {
    super('forbidden', 'PERMISSION_REQUIRED', `This needs the ${permission} permission.`);
  }
}

/** A call that needs a user came without one. */
export class ActorMissingError extends DomainError {
  constructor() {
    super('unauthenticated', 'NOT_AUTHENTICATED', 'Sign in to continue.');
  }
}

/**
 * Who is calling (backend-architecture §5): the user and the permissions they hold, as the gateway
 * forwarded them. A check names exactly one permission; there is no role or admin flag.
 */
export class Actor {
  readonly permissions: ReadonlySet<Permission>;

  /** Unknown names are dropped, so a deprecated grant never breaks a request. */
  constructor(
    readonly userId: string,
    permissions: Iterable<string> = [],
  ) {
    this.permissions = new Set(knownPermissions(permissions));
  }

  can(permission: Permission): boolean {
    return this.permissions.has(permission);
  }

  /** Throws `PermissionRequiredError` unless the actor holds `permission`. */
  require(permission: Permission): void {
    if (!this.can(permission)) throw new PermissionRequiredError(permission);
  }
}

/** The metadata that carries `actor` to another service. */
export function actorMetadata(actor: Actor): Record<string, string> {
  return {
    [USER_ID_METADATA_KEY]: actor.userId,
    [USER_PERMISSIONS_METADATA_KEY]: [...actor.permissions].join(','),
  };
}
