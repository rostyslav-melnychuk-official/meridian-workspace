import { describe, expect, it } from 'vitest';
import type { PermissionGrant } from '../../../domain/permission-grant.js';
import { Session } from '../../../domain/session.js';
import { newSignInAttempt } from '../../../domain/sign-in-attempt.js';
import { User } from '../../../domain/user.js';
import type { PermissionGrantRepository } from '../permission-grant.repository.js';
import type { SessionRepository } from '../session.repository.js';
import type { SignInStore } from '../sign-in.store.js';
import type { UserRepository } from '../user.repository.js';
import { UserAlreadyRegisteredError } from '../../../domain/errors.js';

export interface IdentityStorePorts {
  users: UserRepository;
  sessions: SessionRepository;
  signIns: SignInStore;
  grants: PermissionGrantRepository;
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
      ).rejects.toBeInstanceOf(UserAlreadyRegisteredError);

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

    it('finds nothing for unknown ids, subjects, emails and tokens', async () => {
      const { users, sessions } = await make();

      await expect(users.findById(id(9))).resolves.toBeNull();
      await expect(users.findByGoogleSubject('nobody')).resolves.toBeNull();
      await expect(users.findByEmail('nobody@example.com')).resolves.toBeNull();
      await expect(sessions.findByTokenHash('nothing')).resolves.toBeNull();
    });

    it('finds a user by email case-insensitively, the latest-signed-in first', async () => {
      const { users, signIns } = await make();
      const earlier = User.register(id(1), { ...profile, email: 'GM@Example.com' }, now);
      const later = User.register(
        id(3),
        { ...profile, subject: 'google-2', email: 'gm@example.com' },
        new Date(now.getTime() + DAY),
      );
      await signIns.completeSignIn(earlier, Session.start(id(2), id(1), 'hash-a', now), now);
      await signIns.completeSignIn(later, Session.start(id(4), id(3), 'hash-b', now), now);

      await expect(users.findByEmail('gm@EXAMPLE.com')).resolves.toEqual(later);
    });

    it('finds users by ids, once each, leaving out unknown ids', async () => {
      const { users, signIns } = await make();
      for (const n of [1, 2]) {
        await signIns.completeSignIn(
          User.register(id(n), { ...profile, subject: `g-${n.toString()}` }, now),
          Session.start(id(n + 10), id(n), `hash-${n.toString()}`, now),
          now,
        );
      }

      const found = await users.findByIds([id(2), id(9), id(1), id(2)]);
      expect(found.map((u) => u.id).sort()).toEqual([id(1), id(2)]);
      await expect(users.findByIds([])).resolves.toEqual([]);
    });

    it('lists every user by display name', async () => {
      const { users, signIns } = await make();
      const names = ['Тактик', 'Alpha', 'Чемпіон'];
      for (const [i, displayName] of names.entries()) {
        await signIns.completeSignIn(
          User.register(id(i + 1), { ...profile, subject: `g-${i}`, displayName }, now),
          Session.start(id(i + 10), id(i + 1), `hash-${i}`, now),
          now,
        );
      }

      const listed = await users.list();
      expect(listed.map((u) => u.displayName)).toEqual(
        [...names].sort((a, b) => a.localeCompare(b)),
      );
    });

    describe('permission grants', () => {
      const grant = (
        userId: string,
        permission: PermissionGrant['permission'],
        grantedBy: string | null = null,
        at = now,
      ): PermissionGrant => ({ userId, permission, grantedBy, grantedAt: at });

      async function twoUsers(ports: IdentityStorePorts) {
        for (const n of [1, 2]) {
          await ports.signIns.completeSignIn(
            User.register(id(n), { ...profile, subject: `g-${n}` }, now),
            Session.start(id(n + 10), id(n), `hash-${n}`, now),
            now,
          );
        }
      }

      it('adds grants, keeping an existing pair as it was', async () => {
        const ports = await make();
        await twoUsers(ports);
        await ports.grants.add([grant(id(2), 'character.sheet.create', id(1))]);

        await ports.grants.add([
          grant(id(2), 'character.sheet.create', null, new Date(now.getTime() + DAY)),
          grant(id(2), 'activity.history.read', id(1)),
        ]);

        const held = await ports.grants.listForUser(id(2));
        expect(held).toHaveLength(2);
        expect(held.find((g) => g.permission === 'character.sheet.create')).toEqual(
          grant(id(2), 'character.sheet.create', id(1)),
        );
      });

      it('removes a grant, and removing an absent one does nothing', async () => {
        const ports = await make();
        await twoUsers(ports);
        await ports.grants.add([grant(id(2), 'character.sheet.create', id(1))]);

        await ports.grants.remove(id(2), 'character.sheet.create');
        await ports.grants.remove(id(2), 'character.sheet.create');

        await expect(ports.grants.listForUser(id(2))).resolves.toEqual([]);
      });

      it('lists grants per user, with an empty list for a user without any', async () => {
        const ports = await make();
        await twoUsers(ports);
        await ports.grants.add([grant(id(1), 'character.sheet.create')]);

        const byUser = await ports.grants.listForUsers([id(1), id(2)]);

        expect(byUser.get(id(1))?.map((g) => g.permission)).toEqual(['character.sheet.create']);
        expect(byUser.get(id(2))).toEqual([]);
      });

      it('removes a permission from everyone but one user, or from everyone', async () => {
        const ports = await make();
        await twoUsers(ports);
        await ports.grants.add([
          grant(id(1), 'identity.permission.manage'),
          grant(id(2), 'identity.permission.manage'),
          grant(id(2), 'character.sheet.create'),
        ]);

        await expect(
          ports.grants.removeFromAllExcept('identity.permission.manage', id(1)),
        ).resolves.toBe(1);
        expect((await ports.grants.listForUser(id(2))).map((g) => g.permission)).toEqual([
          'character.sheet.create',
        ]);

        await expect(
          ports.grants.removeFromAllExcept('identity.permission.manage', null),
        ).resolves.toBe(1);
        await expect(ports.grants.listForUser(id(1))).resolves.toEqual([]);
      });

      it('stores sign-in grants with the user, all or nothing', async () => {
        const ports = await make();
        const user = User.register(id(1), profile, now);

        await ports.signIns.completeSignIn(user, Session.start(id(2), id(1), 'hash-a', now), now, [
          grant(id(1), 'identity.permission.manage'),
        ]);
        expect((await ports.grants.listForUser(id(1))).map((g) => g.permission)).toEqual([
          'identity.permission.manage',
        ]);

        // A clashing Google subject fails the whole sign-in: no user, session or grant is kept.
        await expect(
          ports.signIns.completeSignIn(
            User.register(id(3), profile, now),
            Session.start(id(4), id(3), 'hash-b', now),
            now,
            [grant(id(3), 'character.sheet.create')],
          ),
        ).rejects.toThrow();
        await expect(ports.grants.listForUser(id(3))).resolves.toEqual([]);
      });
    });
  });
}
