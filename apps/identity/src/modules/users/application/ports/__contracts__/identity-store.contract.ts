import { describe, expect, it } from 'vitest';
import { Session } from '../../../domain/session.js';
import { newSignInAttempt } from '../../../domain/sign-in-attempt.js';
import { User } from '../../../domain/user.js';
import type { SessionRepository } from '../session.repository.js';
import type { SignInStore } from '../sign-in.store.js';
import type { UserRepository } from '../user.repository.js';

export interface IdentityStorePorts {
  users: UserRepository;
  sessions: SessionRepository;
  signIns: SignInStore;
}

const DAY = 24 * 60 * 60 * 1000;
const now = new Date('2026-12-20T10:00:00.000Z');
const profile = {
  subject: 'google-1',
  email: 'champion@example.com',
  emailVerified: true,
  displayName: 'Чемпіон',
  avatarUrl: null,
};

/**
 * Behaviour every adapter of UserRepository, SessionRepository and SignInStore has, run against
 * the in-memory fakes and the Prisma adapters (backend-testing). `make` returns ports over an
 * empty store; ids must be UUIDs because Postgres stores them as uuid.
 */
export function identityStoreContract(make: () => Promise<IdentityStorePorts>): void {
  const id = (n: number) => `00000000-0000-7000-8000-${n.toString().padStart(12, '0')}`;

  describe('identity store contract', () => {
    it('finishes a sign-in: the user and the session can be read back', async () => {
      const { users, sessions, signIns } = await make();
      const user = User.register(id(1), profile, now);
      const session = Session.start(id(2), user.id, 'hash-a', now);

      await signIns.completeSignIn(user, session, now);

      await expect(users.findById(user.id)).resolves.toEqual(user);
      await expect(users.findByGoogleSubject('google-1')).resolves.toEqual(user);
      await expect(sessions.findByTokenHash('hash-a')).resolves.toEqual(session);
    });

    it('refreshes an existing user on a later sign-in and forgets their expired sessions', async () => {
      const { users, sessions, signIns } = await make();
      const user = User.register(id(1), profile, now);
      const old = Session.start(id(2), user.id, 'hash-old', now);
      await signIns.completeSignIn(user, old, now);
      const later = new Date(now.getTime() + 40 * DAY);
      const refreshed = user.signedIn({ ...profile, displayName: 'Чемпіон Сили' }, later);

      await signIns.completeSignIn(
        refreshed,
        Session.start(id(3), user.id, 'hash-new', later),
        later,
      );

      await expect(users.findById(user.id)).resolves.toEqual(refreshed);
      await expect(sessions.findByTokenHash('hash-old')).resolves.toBeNull();
      await expect(sessions.findByTokenHash('hash-new')).resolves.not.toBeNull();
    });

    it('refuses a second account for the same Google subject and keeps nothing of it', async () => {
      const { users, sessions, signIns } = await make();
      await signIns.completeSignIn(
        User.register(id(1), profile, now),
        Session.start(id(2), id(1), 'hash-a', now),
        now,
      );

      await expect(
        signIns.completeSignIn(
          User.register(id(3), profile, now),
          Session.start(id(4), id(3), 'hash-b', now),
          now,
        ),
      ).rejects.toThrow();

      await expect(users.findById(id(3))).resolves.toBeNull();
      await expect(sessions.findByTokenHash('hash-b')).resolves.toBeNull();
    });

    it('saves an extended session and deletes a session by its token hash', async () => {
      const { sessions, signIns } = await make();
      const session = Session.start(id(2), id(1), 'hash-a', now);
      await signIns.completeSignIn(User.register(id(1), profile, now), session, now);
      const extended = session.extended(new Date(now.getTime() + DAY));

      await sessions.save(extended);
      await expect(sessions.findByTokenHash('hash-a')).resolves.toEqual(extended);

      await sessions.deleteByTokenHash('hash-a');
      await sessions.deleteByTokenHash('hash-a');
      await expect(sessions.findByTokenHash('hash-a')).resolves.toBeNull();
    });

    it('returns an attempt once, and forgets expired attempts', async () => {
      const { signIns } = await make();
      await signIns.saveAttempt(newSignInAttempt('state-1', 'verifier', '/account', now));
      await signIns.saveAttempt(newSignInAttempt('state-2', 'verifier', '/', now));

      await expect(signIns.takeAttempt('state-1')).resolves.toMatchObject({
        state: 'state-1',
        codeVerifier: 'verifier',
        returnTo: '/account',
      });
      await expect(signIns.takeAttempt('state-1')).resolves.toBeNull();

      await signIns.deleteExpiredAttempts(new Date(now.getTime() + DAY));
      await expect(signIns.takeAttempt('state-2')).resolves.toBeNull();
    });

    it('finds nothing for unknown ids, subjects and tokens', async () => {
      const { users, sessions } = await make();

      await expect(users.findById(id(9))).resolves.toBeNull();
      await expect(users.findByGoogleSubject('nobody')).resolves.toBeNull();
      await expect(sessions.findByTokenHash('nothing')).resolves.toBeNull();
    });
  });
}
