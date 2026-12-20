import { Clock } from '@meridian/service-kit';
import { Injectable } from '@nestjs/common';
import { NotAuthenticatedError } from '../../domain/errors.js';
import type { User } from '../../domain/user.js';
import { SessionRepository } from '../ports/session.repository.js';
import { TokenGenerator } from '../ports/token-generator.js';
import { UserRepository } from '../ports/user.repository.js';

export interface ValidateSessionResult {
  user: User;
  expiresAt: Date;
}

/**
 * Who a session token belongs to. Each use pushes the session's end 30 days out, writing at most
 * once an hour, so most calls are a single read.
 */
@Injectable()
export class ValidateSessionUseCase {
  constructor(
    private readonly sessions: SessionRepository,
    private readonly users: UserRepository,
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
    return { user, expiresAt: session.expiresAt };
  }
}
