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
  it('maps a user without an avatar, leaving the optional field out', () => {
    expect(UsersGrpcMapper.user(User.register('u1', profile, at))).toEqual({
      id: 'u1',
      displayName: 'Чемпіон',
      email: 'champion@example.com',
      lastSignedInAt: at,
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
      },
    });
  });
});
