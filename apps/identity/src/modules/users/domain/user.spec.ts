import { describe, expect, it } from 'vitest';
import type { GoogleProfile } from './google-profile.js';
import { User } from './user.js';

const profile: GoogleProfile = {
  subject: 'google-123',
  email: 'champion@example.com',
  emailVerified: true,
  displayName: 'Чемпіон',
  avatarUrl: 'https://lh3.googleusercontent.com/a/photo',
};

describe('User', () => {
  it('authentication › First sign-in creates an account', () => {
    const now = new Date('2026-12-20T10:00:00.000Z');

    const user = User.register('u1', profile, now);

    expect(user.toProps()).toEqual({
      id: 'u1',
      googleSubject: 'google-123',
      email: 'champion@example.com',
      displayName: 'Чемпіон',
      avatarUrl: 'https://lh3.googleusercontent.com/a/photo',
      lastSignedInAt: now,
    });
  });

  it('authentication › Returning user keeps their account', () => {
    const user = User.register('u1', profile, new Date('2026-12-01T00:00:00.000Z'));
    const later = new Date('2026-12-20T10:00:00.000Z');

    const again = user.signedIn(
      { ...profile, displayName: 'Чемпіон Сили', email: 'new@example.com', avatarUrl: null },
      later,
    );

    expect(again.toProps()).toEqual({
      id: 'u1',
      googleSubject: 'google-123',
      email: 'new@example.com',
      displayName: 'Чемпіон Сили',
      avatarUrl: null,
      lastSignedInAt: later,
    });
  });
});
