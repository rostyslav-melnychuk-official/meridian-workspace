import { FixedClock } from '@meridian/service-kit/testing';
import { describe, expect, it } from 'vitest';
import { SessionCache } from './session-cache.js';

const sessionOf = (userId: string) => ({
  user: { id: userId, displayName: 'A', email: 'a@example.com', permissions: [] },
  expiresAt: new Date('2027-01-01T00:00:00.000Z'),
});
const session = sessionOf('0193f4a0-0000-7000-8000-000000000001');

describe('SessionCache', () => {
  it('keeps a session for 30 seconds', () => {
    const clock = new FixedClock();
    const cache = new SessionCache(clock);
    cache.set('token', session);

    clock.advance(29_999);
    expect(cache.get('token')).toBe(session);
    clock.advance(1);
    expect(cache.get('token')).toBeUndefined();
  });

  it('forgets a session on delete', () => {
    const cache = new SessionCache(new FixedClock());
    cache.set('token', session);

    cache.delete('token');

    expect(cache.get('token')).toBeUndefined();
    expect(cache.size).toBe(0);
  });

  it('never keeps the raw token as a key', () => {
    const cache = new SessionCache(new FixedClock());
    cache.set('secret-token', session);

    const keys = [...(cache as unknown as { entries: Map<string, unknown> }).entries.keys()];
    expect(keys).not.toContain('secret-token');
  });

  it("forgets every session of one user and keeps other users' sessions", () => {
    const cache = new SessionCache(new FixedClock());
    cache.set('phone', sessionOf('u1'));
    cache.set('laptop', sessionOf('u1'));
    cache.set('other', sessionOf('u2'));

    cache.deleteUser('u1');

    expect(cache.get('phone')).toBeUndefined();
    expect(cache.get('laptop')).toBeUndefined();
    expect(cache.get('other')).toBeDefined();
    expect(cache.indexedUsers).toBe(1);
  });

  it('keeps the user index in step with deletes, expiry and replacement', () => {
    const clock = new FixedClock();
    const cache = new SessionCache(clock);
    cache.set('a', sessionOf('u1'));
    cache.set('a', sessionOf('u1'));
    cache.set('b', sessionOf('u2'));
    cache.delete('a');
    expect(cache.indexedUsers).toBe(1);

    clock.advance(30_000);
    expect(cache.get('b')).toBeUndefined();
    expect(cache.indexedUsers).toBe(0);
  });

  it('does not let the index outgrow the bound', () => {
    const cache = new SessionCache(new FixedClock());
    for (let i = 0; i < 10_050; i += 1)
      cache.set(`t${i.toString()}`, sessionOf(`u${i.toString()}`));

    expect(cache.size).toBe(10_000);
    expect(cache.indexedUsers).toBe(10_000);
  });
});
