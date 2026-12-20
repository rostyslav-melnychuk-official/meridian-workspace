import { Injectable, Logger } from '@nestjs/common';
import { PermissionGrantRepository } from '../ports/permission-grant.repository.js';
import { UserRepository } from '../ports/user.repository.js';
import { checkPermissionChange, type ChangePermissionInput } from './change-permission.js';

/** Revokes a permission from a user (access-control spec). Revoking one they lack is fine. */
@Injectable()
export class RevokePermissionUseCase {
  private readonly logger = new Logger(RevokePermissionUseCase.name);

  constructor(
    private readonly users: UserRepository,
    private readonly grants: PermissionGrantRepository,
  ) {}

  async execute(input: ChangePermissionInput): Promise<void> {
    const permission = await checkPermissionChange(input, this.users, this.grants);
    await this.grants.remove(input.userId, permission);
    this.logger.log(
      { actorId: input.actor.userId, userId: input.userId, permission },
      'permission revoked',
    );
  }
}
