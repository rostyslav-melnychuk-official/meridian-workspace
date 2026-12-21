import { describe, expect, it } from 'vitest';
import { MeResponseSchema } from './auth.js';
import { UserListResponseSchema, UserPermissionParamsSchema, UserSummarySchema } from './users.js';

const user = {
  id: '0193f4a0-0000-7000-8000-000000000001',
  displayName: 'Чемпіон',
  email: 'champion@example.com',
  permissions: ['character.sheet.create', 'some.future.permission'],
  lastSignedInAt: '2026-12-21T10:00:00.000Z',
};

describe('UserSummarySchema', () => {
  it('accepts a user without an avatar, with permission names it may not know', () => {
    expect(UserSummarySchema.parse(user)).toEqual(user);
  });

  it('has no admin field', () => {
    expect(Object.keys(UserSummarySchema.shape)).not.toContain('isAdmin');
    expect(Object.keys(MeResponseSchema.shape)).not.toContain('isAdmin');
  });

  it('parses a list', () => {
    expect(UserListResponseSchema.parse({ users: [user] }).users).toHaveLength(1);
  });
});

describe('MeResponseSchema permissions', () => {
  it('keeps unknown permission strings and defaults to none', () => {
    const me = { id: user.id, displayName: 'A', email: 'a@example.com' };
    expect(MeResponseSchema.parse(me).permissions).toEqual([]);
    expect(MeResponseSchema.parse({ ...me, permissions: ['x.y.z'] }).permissions).toEqual([
      'x.y.z',
    ]);
  });
});

describe('UserPermissionParamsSchema', () => {
  it('requires a uuid user id', () => {
    expect(
      UserPermissionParamsSchema.safeParse({ userId: 'nope', permission: 'a.b.c' }).success,
    ).toBe(false);
  });
});
