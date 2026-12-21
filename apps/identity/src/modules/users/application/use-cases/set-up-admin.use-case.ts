import { Clock } from '@meridian/service-kit';
import { Injectable, Logger } from '@nestjs/common';
import { AdminEmail } from '../../domain/admin-email.js';
import {
  MANAGE_PERMISSIONS,
  missingAdminGrants,
  permissionsOf,
} from '../../domain/permission-grant.js';
import { PermissionGrantRepository } from '../ports/permission-grant.repository.js';
import { UserRepository } from '../ports/user.repository.js';

export interface SetUpAdminResult {
  /** Whether a user with `ADMIN_EMAIL` exists yet (not before the admin's first sign-in). */
  adminFound: boolean;
  /** Permissions the admin was given now (new in the catalogue since the last run). */
  added: number;
  /** Users who lost `identity.permission.manage` because they aren't the admin. */
  removedManagers: number;
}

/**
 * Admin setup on startup (ADR-019): gives the `ADMIN_EMAIL` admin, if they have signed in before,
 * every catalogue permission they lack, and takes `identity.permission.manage` from everyone else.
 * Idempotent, so replicas starting together are safe. The admin's first sign-in does the rest.
 */
@Injectable()
export class SetUpAdminUseCase {
  private readonly logger = new Logger(SetUpAdminUseCase.name);

  constructor(
    private readonly users: UserRepository,
    private readonly grants: PermissionGrantRepository,
    private readonly adminEmail: AdminEmail,
    private readonly clock: Clock,
  ) {}

  async execute(): Promise<SetUpAdminResult> {
    const admin = this.adminEmail.address
      ? await this.users.findByEmail(this.adminEmail.address)
      : null;
    let added = 0;
    if (admin) {
      const held = permissionsOf(await this.grants.listForUser(admin.id));
      const missing = missingAdminGrants(admin.id, held, this.clock.now());
      await this.grants.add(missing);
      added = missing.length;
    }
    const removedManagers = await this.grants.removeFromAllExcept(
      MANAGE_PERMISSIONS,
      admin?.id ?? null,
    );
    const result = { adminFound: admin !== null, added, removedManagers };
    this.logger.log({ ...result, adminUserId: admin?.id }, 'admin setup done');
    return result;
  }
}
