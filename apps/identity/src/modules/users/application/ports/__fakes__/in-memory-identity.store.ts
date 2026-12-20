import { Session, type SessionProps } from '../../../domain/session.js';
import type { SignInAttempt } from '../../../domain/sign-in-attempt.js';
import { User, type UserProps } from '../../../domain/user.js';
import { SessionRepository } from '../session.repository.js';
import { SignInStore } from '../sign-in.store.js';
import { UserRepository } from '../user.repository.js';

/** The data the in-memory adapters share, as identity's database would. */
export class InMemoryIdentityData {
  readonly users = new Map<string, UserProps>();
  readonly sessions = new Map<string, SessionProps>();
  readonly attempts = new Map<string, SignInAttempt>();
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

  completeSignIn(user: User, session: Session, now: Date): Promise<void> {
    const clash = [...this.data.users.values()].find(
      (u) => u.googleSubject === user.googleSubject && u.id !== user.id,
    );
    if (clash) return Promise.reject(new Error('google_subject already belongs to another user'));
    this.data.users.set(user.id, user.toProps());
    for (const [id, s] of this.data.sessions) {
      if (s.userId === user.id && s.expiresAt.getTime() <= now.getTime()) {
        this.data.sessions.delete(id);
      }
    }
    this.data.sessions.set(session.id, session.toProps());
    return Promise.resolve();
  }
}
