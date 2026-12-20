import { Injectable, Logger } from '@nestjs/common';
import { SessionRepository } from '../ports/session.repository.js';
import { TokenGenerator } from '../ports/token-generator.js';

/** Ends a session. Signing out twice, or with an unknown token, is fine. */
@Injectable()
export class SignOutUseCase {
  private readonly logger = new Logger(SignOutUseCase.name);

  constructor(
    private readonly sessions: SessionRepository,
    private readonly tokens: TokenGenerator,
  ) {}

  async execute({ sessionToken }: { sessionToken: string }): Promise<void> {
    if (!sessionToken) return;
    await this.sessions.deleteByTokenHash(this.tokens.hash(sessionToken));
    this.logger.log('signed out');
  }
}
