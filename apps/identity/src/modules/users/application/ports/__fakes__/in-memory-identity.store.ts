import type { Permission } from '@meridian/permissions';
import type { PermissionGrant } from '../../../domain/permission-grant.js';
import { Session, type SessionProps } from '../../../domain/session.js';
import type { SignInAttempt } from '../../../domain/sign-in-attempt.js';
import { User, type UserProps } from '../../../domain/user.js';
import { PermissionGrantRepository } from '../permission-grant.repository.js';
import { SessionRepository } from '../session.repository.js';
import { SignInStore } from '../sign-in.store.js';
import { UserRepository } from '../user.repository.js';
import { UserAlreadyRegisteredError } from '../../../domain/errors.js';

/** The data the in-memory adapters share, as identity's database would. */
export class InMemoryIdentityData {
  readonly users = new Map<string, UserProps>();
  readonly sessions = new Map<string, SessionProps>();
  readonly attempts = new Map<string, SignInAttempt>();
  /** Keyed by `grantKey(userId, permission)`. */
  readonly grants = new Map<string, PermissionGrant>();

  addGrants(grants: readonly PermissionGrant[]): void {
    for (const grant of grants) {
      if (!this.users.has(grant.userId)) throw new Error('grant for an unknown user');
      const key = grantKey(grant.userId, grant.permission);
      if (!this.grants.has(key)) this.grants.set(key, grant);
    }
  }
}

function grantKey(userId: string, permission: string): string {
  return `${userId} ${permission}`;
}

export class InMemoryUserRepository extends UserRepository {
  constructor(private readonly data: InMemoryIdentityData = new InMemoryIdentityData()) {
    super();
  }

  findById(id: string): Promise<User | null> {
    const props = this.data.users.get(id);
    return Promise.resolve(props ? User.restore(props) : null);
  }

  findByGoogleSubject(subject: string): Promise<User | null> {
    const props = [...this.data.users.values()].find((u) => u.googleSubject === subject);
    return Promise.resolve(props ? User.restore(props) : null);
  }

  findByEmail(email: string): Promise<User | null> {
    const wanted = email.toLowerCase();
    const props = [...this.data.users.values()]
      .filter((u) => u.email.toLowerCase() === wanted)
      .sort((a, b) => b.lastSignedInAt.getTime() - a.lastSignedInAt.getTime())[0];
    return Promise.resolve(props ? User.restore(props) : null);
  }

  list(): Promise<User[]> {
    return Promise.resolve(
      [...this.data.users.values()]
        .sort((a, b) => a.displayName.localeCompare(b.displayName) || a.id.localeCompare(b.id))
        .map((props) => User.restore(props)),
    );
  }

  findByIds(ids: readonly string[]): Promise<User[]> {
    const users = [...new Set(ids)].flatMap((id) => {
      const props = this.data.users.get(id);
      return props ? [User.restore(props)] : [];
    });
    return Promise.resolve(users);
  }
}

export class InMemoryPermissionGrantRepository extends PermissionGrantRepository {
  constructor(private readonly data: InMemoryIdentityData = new InMemoryIdentityData()) {
    super();
  }

  listForUser(userId: string): Promise<PermissionGrant[]> {
    return Promise.resolve([...this.data.grants.values()].filter((g) => g.userId === userId));
  }

  listForUsers(userIds: readonly string[]): Promise<Map<string, PermissionGrant[]>> {
    const byUser = new Map(userIds.map((id): [string, PermissionGrant[]] => [id, []]));
    for (const grant of this.data.grants.values()) byUser.get(grant.userId)?.push(grant);
    return Promise.resolve(byUser);
  }

  add(grants: readonly PermissionGrant[]): Promise<void> {
    try {
      this.data.addGrants(grants);
      return Promise.resolve();
    } catch (err) {
      return Promise.reject(err as Error);
    }
  }

  remove(userId: string, permission: Permission): Promise<void> {
    this.data.grants.delete(grantKey(userId, permission));
    return Promise.resolve();
  }

  removeFromAllExcept(permission: Permission, keepUserId: string | null): Promise<number> {
    let removed = 0;
    for (const [key, grant] of this.data.grants) {
      if (grant.permission === permission && grant.userId !== keepUserId) {
        this.data.grants.delete(key);
        removed += 1;
      }
    }
    return Promise.resolve(removed);
  }
}

export class InMemorySessionRepository extends SessionRepository {
  constructor(private readonly data: InMemoryIdentityData = new InMemoryIdentityData()) {
    super();
  }

  /** Writes made through `save`, so tests can check that a validation didn't write. */
  saves = 0;

  findByTokenHash(tokenHash: string): Promise<Session | null> {
    const props = [...this.data.sessions.values()].find((s) => s.tokenHash === tokenHash);
    return Promise.resolve(props ? Session.restore(props) : null);
  }

  save(session: Session): Promise<void> {
    this.saves += 1;
    this.data.sessions.set(session.id, session.toProps());
    return Promise.resolve();
  }

  deleteByTokenHash(tokenHash: string): Promise<void> {
    for (const [id, s] of this.data.sessions) {
      if (s.tokenHash === tokenHash) this.data.sessions.delete(id);
    }
    return Promise.resolve();
  }
}

export class InMemorySignInStore extends SignInStore {
  constructor(private readonly data: InMemoryIdentityData = new InMemoryIdentityData()) {
    super();
  }

  saveAttempt(attempt: SignInAttempt): Promise<void> {
    this.data.attempts.set(attempt.state, attempt);
    return Promise.resolve();
  }

  takeAttempt(state: string): Promise<SignInAttempt | null> {
    const attempt = this.data.attempts.get(state) ?? null;
    this.data.attempts.delete(state);
    return Promise.resolve(attempt);
  }

  deleteExpiredAttempts(now: Date): Promise<void> {
    for (const [state, a] of this.data.attempts) {
      if (a.expiresAt.getTime() <= now.getTime()) this.data.attempts.delete(state);
    }
    return Promise.resolve();
  }

  completeSignIn(
    user: User,
    session: Session,
    now: Date,
    grants: readonly PermissionGrant[] = [],
  ): Promise<void> {
    const clash = [...this.data.users.values()].find(
      (u) => u.googleSubject === user.googleSubject && u.id !== user.id,
    );
    if (clash) return Promise.reject(new UserAlreadyRegisteredError());
    if (grants.some((g) => g.userId !== user.id)) {
      return Promise.reject(new Error('sign-in grants must be for the signed-in user'));
    }
    this.data.users.set(user.id, user.toProps());
    this.data.addGrants(grants);
    for (const [id, s] of this.data.sessions) {
      if (s.userId === user.id && s.expiresAt.getTime() <= now.getTime()) {
        this.data.sessions.delete(id);
      }
    }
    this.data.sessions.set(session.id, session.toProps());
    return Promise.resolve();
  }
}
