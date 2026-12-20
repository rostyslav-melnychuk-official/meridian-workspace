import { describe, expect, it } from 'vitest';
import { z } from 'zod';
import { UuidV7IdGenerator } from '../ids/id-generator.js';
import { SystemClock } from '../time/clock.js';
import { FixedClock } from './fixed-clock.js';
import { SequentialIdGenerator } from './sequential-id-generator.js';

describe('FixedClock', () => {
  it('returns the same time until moved', () => {
    const clock = new FixedClock('2026-12-20T10:00:00.000Z');

    expect(clock.now().toISOString()).toBe('2026-12-20T10:00:00.000Z');
    clock.advance(1500);
    expect(clock.now().toISOString()).toBe('2026-12-20T10:00:01.500Z');
    clock.set('2027-01-01T00:00:00.000Z');
    expect(clock.now().toISOString()).toBe('2027-01-01T00:00:00.000Z');
  });

  it('hands out copies, so callers cannot move it by mutating a Date', () => {
    const clock = new FixedClock('2026-12-20T10:00:00.000Z');

    clock.now().setFullYear(1999);

    expect(clock.now().getUTCFullYear()).toBe(2026);
  });
});

describe('SystemClock', () => {
  it('returns the current time', () => {
    const before = Date.now();
    const now = new SystemClock().now().getTime();

    expect(now).toBeGreaterThanOrEqual(before);
    expect(now).toBeLessThanOrEqual(Date.now());
  });
});

describe('SequentialIdGenerator', () => {
  it('returns predictable, valid UUIDs in order', () => {
    const ids = new SequentialIdGenerator();

    const [first, second] = [ids.next(), ids.next()];

    expect(first).toBe('00000000-0000-7000-8000-000000000001');
    expect(second).toBe('00000000-0000-7000-8000-000000000002');
    expect(z.uuid().safeParse(first).success).toBe(true);
  });
});

describe('UuidV7IdGenerator', () => {
  it('returns unique, time-ordered UUIDv7 strings', () => {
    const ids = new UuidV7IdGenerator();

    const generated = Array.from({ length: 50 }, () => ids.next());

    expect(new Set(generated).size).toBe(50);
    expect(generated.every((id) => z.uuidv7().safeParse(id).success)).toBe(true);
    expect([...generated].sort()).toEqual(generated);
  });
});
