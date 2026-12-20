import type { Session } from '../../domain/session.js';

export abstract class SessionRepository {
  abstract findByTokenHash(tokenHash: string): Promise<Session | null>;

  /** Stores a changed session (its new expiry). */
  abstract save(session: Session): Promise<void>;

  /** Ends a session. No error when there is none. */
  abstract deleteByTokenHash(tokenHash: string): Promise<void>;
}
