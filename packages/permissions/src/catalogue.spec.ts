import { describe, expect, it } from 'vitest';
import {
  ALL_PERMISSIONS,
  PERMISSIONS,
  isGrantable,
  isPermission,
  knownPermissions,
  type Permission,
} from './catalogue.js';

const NAME = /^[a-z]+(-[a-z]+)*(\.[a-z]+(-[a-z]+)*){2}$/;

describe('permission catalogue', () => {
  it('access-control › Catalogue names are well formed', () => {
    expect(new Set(ALL_PERMISSIONS).size).toBe(ALL_PERMISSIONS.length);
    for (const name of ALL_PERMISSIONS) {
      const info = PERMISSIONS[name];
      expect(name).toMatch(NAME);
      expect(info.domain).toBe(name.split('.')[0]);
      expect(info.description.trim()).not.toBe('');
      expect(typeof info.grantable).toBe('boolean');
    }
  });

  it('holds exactly the spec catalogue, with only permission management not grantable', () => {
    expect(ALL_PERMISSIONS).toEqual([
      'identity.permission.manage',
      'game.campaign.create',
      'activity.history.read',
    ]);
    expect(ALL_PERMISSIONS.filter((p) => !isGrantable(p))).toEqual(['identity.permission.manage']);
  });

  it('recognises only catalogue names', () => {
    expect(isPermission('game.campaign.create')).toBe(true);
    expect(isPermission('game.campaign.fly')).toBe(false);
    // Retired with add-character-sheets: sheet rules are campaign relationships.
    expect(isPermission('character.sheet.create')).toBe(false);
    expect(isPermission('toString')).toBe(false);
    expect(isPermission('')).toBe(false);
  });

  it('keeps known names once each, in catalogue order', () => {
    const kept: Permission[] = knownPermissions([
      'activity.history.read',
      'nope.nope.nope',
      'game.campaign.create',
      'activity.history.read',
    ]);
    expect(kept).toEqual(['game.campaign.create', 'activity.history.read']);
  });
});
