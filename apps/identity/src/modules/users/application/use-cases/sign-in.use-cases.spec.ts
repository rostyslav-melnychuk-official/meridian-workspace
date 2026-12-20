import { FixedClock, SequentialIdGenerator } from '@meridian/service-kit/testing';
import { beforeEach, describe, expect, it } from 'vitest';
import type { GoogleProfile } from '../../domain/google-profile.js';
import {
  InMemoryIdentityData,
  InMemorySessionRepository,
  InMemorySignInStore,
  InMemoryUserRepository,
} from '../ports/__fakes__/in-memory-identity.store.js';
import { SequentialTokenGenerator } from '../ports/__fakes__/sequential-token.generator.js';
import { StubOAuthProvider } from '../ports/__fakes__/stub-oauth.provider.js';
import { CompleteSignInUseCase } from './complete-sign-in.use-case.js';
import { SignOutUseCase } from './sign-out.use-case.js';
import { StartSignInUseCase } from './start-sign-in.use-case.js';
import { ValidateSessionUseCase } from './validate-session.use-case.js';

const DAY = 24 * 60 * 60 * 1000;
const MINUTE = 60 * 1000;

const champion: GoogleProfile = {
  subject: 'google-1',
  email: 'champion@example.com',
  emailVerified: true,
  displayName: 'Чемпіон',
  avatarUrl: 'https://lh3.googleusercontent.com/a/photo',
};

function setup() {
  const data = new InMemoryIdentityData();
  const users = new InMemoryUserRepository(data);
  const sessions = new InMemorySessionRepository(data);
  const signIns = new InMemorySignInStore(data);
  const provider = new StubOAuthProvider();
  const tokens = new SequentialTokenGenerator();
  const ids = new SequentialIdGenerator();
  const clock = new FixedClock('2026-12-20T10:00:00.000Z');
  const start = new StartSignInUseCase(signIns, provider, tokens, clock);
  const complete = new CompleteSignInUseCase(signIns, users, provider, tokens, ids, clock);
  const validate = new ValidateSessionUseCase(sessions, users, tokens, clock);
  const signOut = new SignOutUseCase(sessions, tokens);

  /** A whole sign-in with the profile registered under `code`. */
  async function signIn(profile: GoogleProfile = champion, code = 'code-1', returnTo = '/') {
    provider.profiles.set(code, profile);
    const { state } = await start.execute({ returnTo });
    return complete.execute({ state, code });
  }

  return { data, sessions, provider, clock, start, complete, validate, signOut, signIn };
}

describe('sign-in use cases', () => {
  let t: ReturnType<typeof setup>;
  beforeEach(() => {
    t = setup();
  });

  describe('StartSignIn', () => {
    it('stores an attempt with a safe return path and returns the provider URL', async () => {
      const res = await t.start.execute({ returnTo: '//evil.example/', loginHint: 'player1' });

      expect(res).toEqual({
        state: 'token-1',
        authorizationUrl: 'https://provider.test/authorize?state=token-1&login_hint=player1',
      });
      expect(t.data.attempts.get('token-1')).toMatchObject({
        codeVerifier: 'token-2',
        returnTo: '/',
      });
    });

    it('forgets expired attempts when a new sign-in starts', async () => {
      await t.start.execute({});
      t.clock.advance(11 * MINUTE);

      await t.start.execute({});

      expect([...t.data.attempts.keys()]).toEqual(['token-3']);
    });
  });

  describe('CompleteSignIn', () => {
    it('authentication › First sign-in creates an account', async () => {
      const res = await t.signIn(champion, 'code-1', '/account');

      expect(res.returnTo).toBe('/account');
      expect(res.user.toProps()).toMatchObject({
        id: '00000000-0000-7000-8000-000000000001',
        googleSubject: 'google-1',
        email: 'champion@example.com',
        displayName: 'Чемпіон',
        avatarUrl: 'https://lh3.googleusercontent.com/a/photo',
      });
      expect(res.sessionToken).toBe('token-3');
      expect(res.expiresAt).toEqual(new Date('2027-01-19T10:00:00.000Z'));
      // Only the hash of the token is stored.
      expect([...t.data.sessions.values()].map((s) => s.tokenHash)).toEqual(['hash(token-3)']);
    });

    it('authentication › Returning user keeps their account', async () => {
      const first = await t.signIn(champion, 'code-1');
      t.clock.advance(DAY);

      const again = await t.signIn({ ...champion, displayName: 'Чемпіон Сили' }, 'code-2');

      expect(again.user.id).toBe(first.user.id);
      expect(again.user.displayName).toBe('Чемпіон Сили');
      expect(t.data.users.size).toBe(1);
    });

    it('passes the stored PKCE verifier to the code exchange', async () => {
      await t.signIn();

      expect(t.provider.exchanges).toEqual([
        { code: 'code-1', state: 'token-1', codeVerifier: 'token-2' },
      ]);
    });

    it('authentication › Google account without a verified email is refused', async () => {
      const error = await t.signIn({ ...champion, emailVerified: false }).catch((e: unknown) => e);

      expect(error).toMatchObject({ code: 'EMAIL_NOT_VERIFIED', kind: 'forbidden' });
      expect(t.data.users.size).toBe(0);
      expect(t.data.sessions.size).toBe(0);
    });

    it('authentication › Stale sign-in is refused', async () => {
      t.provider.profiles.set('code-1', champion);
      const { state } = await t.start.execute({});
      t.clock.advance(10 * MINUTE);

      await expect(t.complete.execute({ state, code: 'code-1' })).rejects.toMatchObject({
        code: 'SIGN_IN_EXPIRED',
      });
      expect(t.provider.exchanges).toEqual([]);
      expect(t.data.sessions.size).toBe(0);
    });

    it('refuses a state that was already used', async () => {
      t.provider.profiles.set('code-1', champion);
      const { state } = await t.start.execute({});
      await t.complete.execute({ state, code: 'code-1' });

      await expect(t.complete.execute({ state, code: 'code-1' })).rejects.toMatchObject({
        code: 'SIGN_IN_EXPIRED',
      });
    });

    it('fails with SIGN_IN_FAILED when the provider refuses the code', async () => {
      const { state } = await t.start.execute({});

      await expect(t.complete.execute({ state, code: 'bad' })).rejects.toMatchObject({
        code: 'SIGN_IN_FAILED',
      });
    });
  });

  describe('ValidateSession', () => {
    it('returns the user and the session expiry', async () => {
      const { sessionToken, user } = await t.signIn();

      const res = await t.validate.execute({ sessionToken });

      expect(res.user).toEqual(user);
      expect(res.expiresAt).toEqual(new Date('2027-01-19T10:00:00.000Z'));
    });

    it('authentication › Session is extended by use', async () => {
      const { sessionToken } = await t.signIn();
      t.clock.advance(20 * DAY);

      const res = await t.validate.execute({ sessionToken });

      expect(res.expiresAt).toEqual(new Date(t.clock.now().getTime() + 30 * DAY));
    });

    it('does not write when the session was extended less than an hour ago', async () => {
      const { sessionToken } = await t.signIn();
      t.clock.advance(59 * MINUTE);

      await t.validate.execute({ sessionToken });

      expect(t.sessions.saves).toBe(0);
    });

    it('authentication › Unused session expires', async () => {
      const { sessionToken } = await t.signIn();
      t.clock.advance(31 * DAY);

      await expect(t.validate.execute({ sessionToken })).rejects.toMatchObject({
        code: 'NOT_AUTHENTICATED',
        kind: 'unauthenticated',
      });
    });

    it.each(['', 'unknown-token'])('refuses the token %j', async (sessionToken) => {
      await expect(t.validate.execute({ sessionToken })).rejects.toMatchObject({
        code: 'NOT_AUTHENTICATED',
      });
    });
  });

  describe('SignOut', () => {
    it('authentication › Ended session cannot be reused', async () => {
      const { sessionToken } = await t.signIn();

      await t.signOut.execute({ sessionToken });

      await expect(t.validate.execute({ sessionToken })).rejects.toMatchObject({
        code: 'NOT_AUTHENTICATED',
      });
    });

    it('is fine with an unknown or empty token', async () => {
      await expect(t.signOut.execute({ sessionToken: 'nope' })).resolves.toBeUndefined();
      await expect(t.signOut.execute({ sessionToken: '' })).resolves.toBeUndefined();
    });
  });
});
