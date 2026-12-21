import { ALL_PERMISSIONS } from '@meridian/permissions';
import { describe, expect, it } from 'vitest';
import { AdminEmail } from './admin-email.js';
import { missingAdminGrants, permissionsOf } from './permission-grant.js';

const now = new Date('2026-12-21T10:00:00.000Z');

describe('AdminEmail', () => {
  it('access-control › Admin email is compared case-insensitively', () => {
    const admin = AdminEmail.of('  GM@Example.com ');
    expect(admin.matches('gm@example.com')).toBe(true);
    expect(admin.matches('GM@EXAMPLE.COM')).toBe(true);
    expect(admin.matches('other@example.com')).toBe(false);
    expect(admin.address).toBe('gm@example.com');
  });

  it('matches nothing when unset or blank', () => {
    for (const admin of [AdminEmail.of(undefined), AdminEmail.of('  '), AdminEmail.none()]) {
      expect(admin.isSet).toBe(false);
      expect(admin.matches('')).toBe(false);
      expect(admin.matches('gm@example.com')).toBe(false);
    }
  });
});

describe('missingAdminGrants', () => {
  it('gives every catalogue permission, granted by the system, to a user with none', () => {
    const grants = missingAdminGrants('u1', [], now);
    expect(grants.map((g) => g.permission)).toEqual(ALL_PERMISSIONS);
    expect(
      grants.every((g) => g.grantedBy === null && g.userId === 'u1' && g.grantedAt === now),
    ).toBe(true);
  });

  it('returns only what is missing', () => {
    const held = ALL_PERMISSIONS.filter((p) => p !== 'activity.history.read');
    expect(missingAdminGrants('u1', held, now).map((g) => g.permission)).toEqual([
      'activity.history.read',
    ]);
    expect(missingAdminGrants('u1', ALL_PERMISSIONS, now)).toEqual([]);
  });
});

describe('permissionsOf', () => {
  it('lists the names once each, in catalogue order', () => {
    const grant = (permission: (typeof ALL_PERMISSIONS)[number]) => ({
      userId: 'u1',
      permission,
      grantedBy: null,
      grantedAt: now,
    });
    expect(permissionsOf([grant('activity.history.read'), grant('game.campaign.create')])).toEqual([
      'game.campaign.create',
      'activity.history.read',
    ]);
  });
});
