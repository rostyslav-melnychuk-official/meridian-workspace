import type { Permission } from '@meridian/permissions';
import type { Actor } from '@meridian/service-kit';
import { Injectable } from '@nestjs/common';
import { permissionsOf } from '../../domain/permission-grant.js';
import type { User } from '../../domain/user.js';
import { PermissionGrantRepository } from '../ports/permission-grant.repository.js';
import { UserRepository } from '../ports/user.repository.js';
import { requireManager } from './require-manager.js';

export interface UserWithPermissions {
  user: User;
  permissions: Permission[];
}

/** Every user with their permissions, by display name; for holders of the manage permission. */
@Injectable()
export class ListUsersUseCase {
  constructor(
    private readonly users: UserRepository,
    private readonly grants: PermissionGrantRepository,
  ) {}

  async execute({ actor }: { actor: Actor }): Promise<UserWithPermissions[]> {
    await requireManager(actor, this.grants);
    const users = await this.users.list();
    const byUser = await this.grants.listForUsers(users.map((u) => u.id));
    return users.map((user) => ({ user, permissions: permissionsOf(byUser.get(user.id) ?? []) }));
  }
}
