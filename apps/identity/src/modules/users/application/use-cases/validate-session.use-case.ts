import type { Permission } from '@meridian/permissions';
import { Clock } from '@meridian/service-kit';
import { Injectable } from '@nestjs/common';
import { NotAuthenticatedError } from '../../domain/errors.js';
import { permissionsOf } from '../../domain/permission-grant.js';
import type { User } from '../../domain/user.js';
import { PermissionGrantRepository } from '../ports/permission-grant.repository.js';
import { SessionRepository } from '../ports/session.repository.js';
import { TokenGenerator } from '../ports/token-generator.js';
import { UserRepository } from '../ports/user.repository.js';

export interface ValidateSessionResult {
  user: User;
  expiresAt: Date;
  /** The user's stored permissions: the only access data (ADR-019). */
  permissions: Permission[];
}

/**
 * Who a session token belongs to. Each use pushes the session's end 30 days out, writing at most
 * once an hour, so most calls are a single read of the session, the user and their grants. No
 * email is compared here: admin setup has already stored the admin's permissions.
 */
@Injectable()
export class ValidateSessionUseCase {
  constructor(
    private readonly sessions: SessionRepository,
    private readonly users: UserRepository,
    private readonly grants: PermissionGrantRepository,
    private readonly tokens: TokenGenerator,
    private readonly clock: Clock,
  ) {}

  async execute({ sessionToken }: { sessionToken: string }): Promise<ValidateSessionResult> {
    if (!sessionToken) throw new NotAuthenticatedError();
    const now = this.clock.now();
    let session = await this.sessions.findByTokenHash(this.tokens.hash(sessionToken));
    if (!session || session.isExpired(now)) throw new NotAuthenticatedError();

    const user = await this.users.findById(session.userId);
    if (!user) throw new NotAuthenticatedError();

    if (session.shouldExtend(now)) {
      session = session.extended(now);
      await this.sessions.save(session);
    }
    const permissions = permissionsOf(await this.grants.listForUser(user.id));
    return { user, expiresAt: session.expiresAt, permissions };
  }
}
