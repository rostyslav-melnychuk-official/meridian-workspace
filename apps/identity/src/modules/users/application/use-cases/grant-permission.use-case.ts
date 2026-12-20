import { Clock } from '@meridian/service-kit';
import { Injectable, Logger } from '@nestjs/common';
import { PermissionGrantRepository } from '../ports/permission-grant.repository.js';
import { UserRepository } from '../ports/user.repository.js';
import { checkPermissionChange, type ChangePermissionInput } from './change-permission.js';

/** Grants a permission to a user (access-control spec). Granting it again changes nothing. */
@Injectable()
export class GrantPermissionUseCase {
  private readonly logger = new Logger(GrantPermissionUseCase.name);

  constructor(
    private readonly users: UserRepository,
    private readonly grants: PermissionGrantRepository,
    private readonly clock: Clock,
  ) {}

  async execute(input: ChangePermissionInput): Promise<void> {
    const permission = await checkPermissionChange(input, this.users, this.grants);
    await this.grants.add([
      {
        userId: input.userId,
        permission,
        grantedBy: input.actor.userId,
        grantedAt: this.clock.now(),
      },
    ]);
    this.logger.log(
      { actorId: input.actor.userId, userId: input.userId, permission },
      'permission granted',
    );
  }
}
