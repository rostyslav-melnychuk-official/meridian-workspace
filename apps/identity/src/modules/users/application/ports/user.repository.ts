import type { User } from '../../domain/user.js';

export abstract class UserRepository {
  abstract findById(id: string): Promise<User | null>;
  abstract findByGoogleSubject(subject: string): Promise<User | null>;

  /**
   * The user with this email, compared case-insensitively. If several have it (an email moved
   * between Google accounts), the one who signed in last.
   */
  abstract findByEmail(email: string): Promise<User | null>;

  /** Every user, by display name. */
  abstract list(): Promise<User[]>;

  /** The users with these ids (UUIDs), in no particular order; unknown ids are left out. */
  abstract findByIds(ids: readonly string[]): Promise<User[]>;
}
