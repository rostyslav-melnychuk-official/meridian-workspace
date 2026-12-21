import { describe, expect, it } from 'vitest';
import { IdentityMapper } from './identity.mapper.js';

describe('IdentityMapper.toPingResponse', () => {
  it('maps the proto response to the REST contract with an ISO time', () => {
    expect(
      IdentityMapper.toPingResponse({
        message: 'pong',
        respondedAt: new Date('2026-12-20T10:00:00.000Z'),
      }),
    ).toEqual({ message: 'pong', respondedAt: '2026-12-20T10:00:00.000Z' });
  });

  it('rejects a response without a time', () => {
    expect(() =>
      IdentityMapper.toPingResponse({ message: 'pong', respondedAt: undefined }),
    ).toThrow(/responded_at/);
  });
});

describe('IdentityMapper users and sessions', () => {
  const user = {
    id: '0193f4a0-0000-7000-8000-000000000001',
    displayName: 'Чемпіон',
    email: 'champion@example.com',
    lastSignedInAt: new Date('2026-12-20T10:00:00.000Z'),
    permissions: ['character.sheet.create'],
  };
  const expiresAt = new Date('2027-01-19T10:00:00.000Z');

  it('maps a user to /api/me, with the avatar only when there is one', () => {
    expect(IdentityMapper.toMe(user)).toEqual({
      id: user.id,
      displayName: 'Чемпіон',
      email: 'champion@example.com',
      permissions: ['character.sheet.create'],
    });
    expect(IdentityMapper.toMe({ ...user, avatarUrl: 'https://x/p' })).toMatchObject({
      avatarUrl: 'https://x/p',
    });
  });

  it('maps a completed sign-in and a validated session', () => {
    expect(
      IdentityMapper.toCompletedSignIn({ sessionToken: 't', expiresAt, returnTo: '/a', user }),
    ).toMatchObject({ sessionToken: 't', expiresAt, returnTo: '/a', user: { id: user.id } });
    expect(IdentityMapper.toValidatedSession({ user, expiresAt })).toMatchObject({
      expiresAt,
      user: { displayName: 'Чемпіон' },
    });
  });

  it('rejects responses without a user or an expiry', () => {
    expect(() => IdentityMapper.toMe(undefined)).toThrow(/no user/);
    expect(() => IdentityMapper.toValidatedSession({ user, expiresAt: undefined })).toThrow(
      /expires_at/,
    );
  });

  it('drops permission names it does not know, and reads a missing list as none', () => {
    expect(
      IdentityMapper.toMe({ ...user, permissions: ['retired.old.thing', 'activity.history.read'] })
        .permissions,
    ).toEqual(['activity.history.read']);
    const withoutList = { ...user } as Partial<typeof user>;
    delete withoutList.permissions;
    expect(IdentityMapper.toMe(withoutList as typeof user).permissions).toEqual([]);
  });

  it('maps listed users with an ISO last sign-in time', () => {
    expect(IdentityMapper.toUserSummaries({ users: [user] })).toEqual([
      {
        id: user.id,
        displayName: 'Чемпіон',
        email: 'champion@example.com',
        permissions: ['character.sheet.create'],
        lastSignedInAt: '2026-12-20T10:00:00.000Z',
      },
    ]);
    expect(IdentityMapper.toUserSummaries({} as { users: [] })).toEqual([]);
  });
});

describe('IdentityMapper.toUserProfiles', () => {
  it('maps profiles with the avatar only when there is one, and a missing list as none', () => {
    expect(
      IdentityMapper.toUserProfiles({
        profiles: [
          { id: 'a', displayName: 'Чемпіон', avatarUrl: 'https://x/p' },
          { id: 'b', displayName: 'Тінь', avatarUrl: '' },
        ],
      }),
    ).toEqual([
      { id: 'a', displayName: 'Чемпіон', avatarUrl: 'https://x/p' },
      { id: 'b', displayName: 'Тінь' },
    ]);
    expect(IdentityMapper.toUserProfiles({} as { profiles: [] })).toEqual([]);
  });
});
