import type { PermissionGrant } from '../../domain/permission-grant.js';
import type { Session } from '../../domain/session.js';
import type { SignInAttempt } from '../../domain/sign-in-attempt.js';
import type { User } from '../../domain/user.js';

/** Sign-in attempts and the writes that finish a sign-in. */
export abstract class SignInStore {
  abstract saveAttempt(attempt: SignInAttempt): Promise<void>;

  /** Removes and returns the attempt, so it can be used only once. Null when there is none. */
  abstract takeAttempt(state: string): Promise<SignInAttempt | null>;

  /** Housekeeping: forgets attempts that expired before `now`. */
  abstract deleteExpiredAttempts(now: Date): Promise<void>;

  /**
   * Saves the signed-in user (created or refreshed), their new session and `grants` (admin setup;
   * pairs that exist are kept as they were), and forgets the user's expired sessions, all or
   * nothing. Fails with `UserAlreadyRegisteredError`, saving nothing, when `user` is new but its
   * Google subject already belongs to another user.
   */
  abstract completeSignIn(
    user: User,
    session: Session,
    now: Date,
    grants?: readonly PermissionGrant[],
  ): Promise<void>;
}
