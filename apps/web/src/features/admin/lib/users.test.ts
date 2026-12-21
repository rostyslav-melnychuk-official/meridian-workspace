import { describe, expect, it } from 'vitest';
import { aUserSummary } from '../../../test/fixtures';
import { applyChange, GRANTABLE_PERMISSIONS, toUserRow } from './users';

describe('toUserRow', () => {
  it('offers a checkbox per grantable permission, ticked where held', () => {
    const row = toUserRow(aUserSummary({ permissions: ['character.sheet.update', 'gone.old.x'] }));

    expect(row.permissions.map((p) => p.permission)).toEqual(GRANTABLE_PERMISSIONS);
    expect(row.permissions.filter((p) => p.granted).map((p) => p.permission)).toEqual([
      'character.sheet.update',
    ]);
    expect(row.permissions[0]?.label).toBe('Create campaigns, becoming their GM');
    expect(row.managesPermissions).toBe(false);
    expect(row.nameLang).toBe('uk');
  });

  it('never offers the permission only ADMIN_EMAIL gives, and marks its holder', () => {
    const row = toUserRow(aUserSummary({ permissions: ['identity.permission.manage'] }));

    expect(row.permissions.map((p) => p.permission)).not.toContain('identity.permission.manage');
    expect(row.managesPermissions).toBe(true);
  });
});

describe('applyChange', () => {
  const list = { users: [aUserSummary({ id: 'a' }), aUserSummary({ id: 'b' })] };

  it('grants and revokes for one user only', () => {
    const granted = applyChange(list, {
      userId: 'a',
      permission: 'character.sheet.create',
      granted: true,
    });
    expect(granted?.users.map((u) => u.permissions)).toEqual([['character.sheet.create'], []]);

    const revoked = applyChange(granted, {
      userId: 'a',
      permission: 'character.sheet.create',
      granted: false,
    });
    expect(revoked?.users.map((u) => u.permissions)).toEqual([[], []]);
  });

  it('leaves an empty cache alone', () => {
    expect(
      applyChange(undefined, { userId: 'a', permission: 'character.sheet.create', granted: true }),
    ).toBeUndefined();
  });
});
