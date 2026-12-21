import type { Actor } from '@meridian/service-kit';
import { Injectable } from '@nestjs/common';
import { TooManyUserIdsError } from '../../domain/errors.js';
import type { User } from '../../domain/user.js';
import { UserRepository } from '../ports/user.repository.js';

/** Most ids one lookup takes (a campaign has tens of members). */
export const MAX_PROFILE_IDS = 200;

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/**
 * The users behind ids that other services return, so their names can be shown (ADR-020). Any
 * signed-in actor may ask: presentation exposes only id, display name and avatar, never email or
 * permissions. Ids that aren't UUIDs can't name a user and are left out like unknown ones.
 */
@Injectable()
export class GetUserProfilesUseCase {
  constructor(private readonly users: UserRepository) {}

  async execute({ userIds }: { actor: Actor; userIds: readonly string[] }): Promise<User[]> {
    const ids = [...new Set(userIds)];
    if (ids.length > MAX_PROFILE_IDS) throw new TooManyUserIdsError(MAX_PROFILE_IDS);
    return this.users.findByIds(ids.filter((id) => UUID.test(id)));
  }
}
