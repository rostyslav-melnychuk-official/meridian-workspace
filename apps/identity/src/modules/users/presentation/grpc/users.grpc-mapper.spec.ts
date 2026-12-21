import { describe, expect, it } from 'vitest';
import { User } from '../../domain/user.js';
import { UsersGrpcMapper } from './users.grpc-mapper.js';

const at = new Date('2026-12-20T10:00:00.000Z');
const profile = {
  subject: 'google-1',
  email: 'champion@example.com',
  emailVerified: true,
  displayName: 'Чемпіон',
  avatarUrl: null,
};

describe('UsersGrpcMapper', () => {
  it('maps profiles with name and avatar only, never email or permissions', () => {
    const withAvatar = User.register('u1', { ...profile, avatarUrl: 'https://x/photo' }, at);
    const without = User.register('u2', { ...profile, subject: 'google-2' }, at);

    expect(UsersGrpcMapper.userProfiles([withAvatar, without])).toEqual({
      profiles: [
        { id: 'u1', displayName: 'Чемпіон', avatarUrl: 'https://x/photo' },
        { id: 'u2', displayName: 'Чемпіон' },
      ],
    });
  });

  it('maps a user without an avatar, leaving the optional field out', () => {
    expect(UsersGrpcMapper.user(User.register('u1', profile, at), [])).toEqual({
      id: 'u1',
      displayName: 'Чемпіон',
      email: 'champion@example.com',
      lastSignedInAt: at,
      permissions: [],
    });
  });

  it('maps a completed sign-in with its token, expiry and return path', () => {
    const user = User.register('u1', { ...profile, avatarUrl: 'https://x/photo' }, at);

    expect(
      UsersGrpcMapper.completeSignIn({
        sessionToken: 't',
        expiresAt: at,
        returnTo: '/account',
        user,
        permissions: ['character.sheet.create'],
      }),
    ).toEqual({
      sessionToken: 't',
      expiresAt: at,
      returnTo: '/account',
      user: {
        id: 'u1',
        displayName: 'Чемпіон',
        email: 'champion@example.com',
        avatarUrl: 'https://x/photo',
        lastSignedInAt: at,
        permissions: ['character.sheet.create'],
      },
    });
  });

  it('maps every listed user with their permissions', () => {
    const a = User.register('u1', profile, at);
    const b = User.register('u2', { ...profile, subject: 'google-2' }, at);

    const res = UsersGrpcMapper.listUsers([
      { user: a, permissions: ['identity.permission.manage'] },
      { user: b, permissions: [] },
    ]);

    expect(res.users.map((u) => [u.id, u.permissions])).toEqual([
      ['u1', ['identity.permission.manage']],
      ['u2', []],
    ]);
  });
});
