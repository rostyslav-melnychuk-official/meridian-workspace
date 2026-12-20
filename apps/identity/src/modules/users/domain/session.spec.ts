import { describe, expect, it } from 'vitest';
import { Session, SESSION_TTL_MS } from './session.js';
import { isAttemptExpired, newSignInAttempt } from './sign-in-attempt.js';

const DAY = 24 * 60 * 60 * 1000;
const start = new Date('2026-12-01T00:00:00.000Z');
const at = (ms: number) => new Date(start.getTime() + ms);

describe('Session', () => {
  it('is valid for 30 days after it starts', () => {
    const session = Session.start('s1', 'u1', 'hash', start);

    expect(session.expiresAt).toEqual(at(SESSION_TTL_MS));
    expect(session.isExpired(at(SESSION_TTL_MS - 1))).toBe(false);
    expect(session.isExpired(at(SESSION_TTL_MS))).toBe(true);
  });

  it('is extended by use for another 30 days', () => {
    const session = Session.start('s1', 'u1', 'hash', start);

    const extended = session.extended(at(20 * DAY));

    expect(extended.expiresAt).toEqual(at(50 * DAY));
    expect(extended.lastUsedAt).toEqual(at(20 * DAY));
  });

  it('is worth extending only after an hour without one', () => {
    const session = Session.start('s1', 'u1', 'hash', start);

    expect(session.shouldExtend(at(59 * 60 * 1000))).toBe(false);
    expect(session.shouldExtend(at(60 * 60 * 1000))).toBe(true);
  });
});

describe('SignInAttempt', () => {
  it('expires 10 minutes after it starts', () => {
    const attempt = newSignInAttempt('state', 'verifier', '/', start);

    expect(isAttemptExpired(attempt, at(10 * 60 * 1000 - 1))).toBe(false);
    expect(isAttemptExpired(attempt, at(10 * 60 * 1000))).toBe(true);
  });
});
