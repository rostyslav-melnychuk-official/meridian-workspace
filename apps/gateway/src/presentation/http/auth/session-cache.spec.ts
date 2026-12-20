import { FixedClock } from '@meridian/service-kit/testing';
import { describe, expect, it } from 'vitest';
import { SessionCache } from './session-cache.js';

const session = {
  user: { id: '0193f4a0-0000-7000-8000-000000000001', displayName: 'A', email: 'a@example.com' },
  expiresAt: new Date('2027-01-01T00:00:00.000Z'),
};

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
});
