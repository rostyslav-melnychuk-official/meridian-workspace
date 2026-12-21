import { describe, expect, it } from 'vitest';
import { MeResponseSchema, SignInErrorCodeSchema } from './auth.js';

const me = {
  id: '0193f4a0-0000-7000-8000-000000000001',
  displayName: 'Чемпіон',
  email: 'champion@example.com',
};

describe('MeResponseSchema', () => {
  it('accepts a user without an avatar', () => {
    expect(MeResponseSchema.parse(me)).toEqual({ ...me, permissions: [] });
  });

  it('requires an email', () => {
    const { email: _email, ...withoutEmail } = me;
    expect(MeResponseSchema.safeParse(withoutEmail).success).toBe(false);
  });
});

describe('SignInErrorCodeSchema', () => {
  it('rejects unknown codes', () => {
    expect(SignInErrorCodeSchema.safeParse('NOPE').success).toBe(false);
  });
});
