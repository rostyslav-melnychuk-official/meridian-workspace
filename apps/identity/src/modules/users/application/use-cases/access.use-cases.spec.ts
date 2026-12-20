import { ALL_PERMISSIONS } from '@meridian/permissions';
import { Actor } from '@meridian/service-kit';
import { describe, expect, it } from 'vitest';
import { profileOf, useCaseKit } from './__testing__/use-case-kit.js';

const ADMIN = 'gm@example.com';
const gm = profileOf('gm', ADMIN);
const player = profileOf('player1');

/** The admin and a player, both signed in, as identity has them after sign-in. */
async function adminAndPlayer(kit = useCaseKit({ adminEmail: ADMIN })) {
  const admin = await kit.signIn(gm);
  const p = await kit.signIn(player);
  return { kit, admin, player: p, adminActor: await kit.actorOf(admin.user.id) };
}

async function permissionsOf(kit: ReturnType<typeof useCaseKit>, userId: string) {
  return (await kit.grants.listForUser(userId)).map((g) => g.permission).sort();
}

describe('admin setup on sign-in', () => {
  it("access-control › Admin's first sign-in on an empty database", async () => {
    const kit = useCaseKit({ adminEmail: ADMIN });

    const res = await kit.signIn(gm);

    expect(res.permissions).toEqual(ALL_PERMISSIONS);
    const stored = await kit.grants.listForUser(res.user.id);
    expect(stored.every((g) => g.grantedBy === null)).toBe(true);
    const { permissions } = await kit.validate.execute({ sessionToken: res.sessionToken });
    expect(permissions).toEqual(ALL_PERMISSIONS);
  });

  it('access-control › Admin email is compared case-insensitively', async () => {
    const kit = useCaseKit({ adminEmail: 'GM@Example.com' });
    const res = await kit.signIn(gm);
    expect(res.permissions).toEqual(ALL_PERMISSIONS);
  });

  it('access-control › New user holds no permissions', async () => {
    const kit = useCaseKit({ adminEmail: ADMIN });

    const res = await kit.signIn(player);

    expect(res.permissions).toEqual([]);
    const { permissions } = await kit.validate.execute({ sessionToken: res.sessionToken });
    expect(permissions).toEqual([]);
  });

  it("tops up only what the admin lacks on a later sign-in, keeping existing grants' details", async () => {
    const kit = useCaseKit({ adminEmail: ADMIN });
    const first = await kit.signIn(gm);
    await kit.grants.remove(first.user.id, 'activity.history.read');
    const before = await kit.grants.listForUser(first.user.id);
    kit.clock.advance(60_000);

    const again = await kit.signIn(gm);

    expect(again.permissions).toEqual(ALL_PERMISSIONS);
    const after = await kit.grants.listForUser(first.user.id);
    for (const grant of before) expect(after).toContainEqual(grant);
    expect(after.find((g) => g.permission === 'activity.history.read')?.grantedAt).toEqual(
      kit.clock.now(),
    );
  });

  it('compares no email on validation: stored permissions are all that count', async () => {
    const { kit, admin } = await adminAndPlayer();
    kit.setAdminEmail('someone-else@example.com');

    const { permissions } = await kit.validate.execute({ sessionToken: admin.sessionToken });

    expect(permissions).toEqual(ALL_PERMISSIONS);
  });
});

describe('admin setup on startup', () => {
  it('access-control › New permission reaches the admin on restart', async () => {
    const { kit, admin, player: p } = await adminAndPlayer();
    // As if activity.history.read were new in the catalogue since the admin last signed in.
    await kit.grants.remove(admin.user.id, 'activity.history.read');

    const result = await kit.setUpAdmin.execute();

    expect(result).toEqual({ adminFound: true, added: 1, removedManagers: 0 });
    expect(await permissionsOf(kit, admin.user.id)).toEqual([...ALL_PERMISSIONS].sort());
    expect(await permissionsOf(kit, p.user.id)).toEqual([]);
  });

  it('access-control › Changing the admin email moves permission management', async () => {
    const { kit, admin, player: p } = await adminAndPlayer();
    kit.setAdminEmail(player.email);

    const result = await kit.setUpAdmin.execute();

    expect(result).toEqual({ adminFound: true, added: ALL_PERMISSIONS.length, removedManagers: 1 });
    expect(await permissionsOf(kit, admin.user.id)).toEqual(
      ALL_PERMISSIONS.filter((x) => x !== 'identity.permission.manage').sort(),
    );
    expect(await permissionsOf(kit, p.user.id)).toEqual([...ALL_PERMISSIONS].sort());
  });

  it('removes permission management from everyone when ADMIN_EMAIL is unset', async () => {
    const { kit, admin } = await adminAndPlayer();
    kit.setAdminEmail(undefined);

    await expect(kit.setUpAdmin.execute()).resolves.toEqual({
      adminFound: false,
      added: 0,
      removedManagers: 1,
    });
    expect(await permissionsOf(kit, admin.user.id)).not.toContain('identity.permission.manage');
  });

  it('does nothing before the admin has signed in, and nothing when run twice', async () => {
    const kit = useCaseKit({ adminEmail: ADMIN });
    await kit.signIn(player);

    await expect(kit.setUpAdmin.execute()).resolves.toEqual({
      adminFound: false,
      added: 0,
      removedManagers: 0,
    });

    await kit.signIn(gm);
    await expect(kit.setUpAdmin.execute()).resolves.toEqual({
      adminFound: true,
      added: 0,
      removedManagers: 0,
    });
  });
});

describe('managing permissions', () => {
  it('access-control › Admin grants a permission', async () => {
    const { kit, adminActor, player: p } = await adminAndPlayer();

    await kit.grant.execute({
      actor: adminActor,
      userId: p.user.id,
      permission: 'character.sheet.create',
    });

    expect(await kit.grants.listForUser(p.user.id)).toEqual([
      {
        userId: p.user.id,
        permission: 'character.sheet.create',
        grantedBy: adminActor.userId,
        grantedAt: kit.clock.now(),
      },
    ]);
    const listed = await kit.listUsers.execute({ actor: adminActor });
    expect(listed.find((u) => u.user.id === p.user.id)?.permissions).toEqual([
      'character.sheet.create',
    ]);
  });

  it('access-control › Admin revokes a permission', async () => {
    const { kit, adminActor, player: p } = await adminAndPlayer();
    const input = { actor: adminActor, userId: p.user.id, permission: 'character.sheet.create' };
    await kit.grant.execute(input);

    await kit.revoke.execute(input);
    await kit.revoke.execute(input);

    expect(await kit.grants.listForUser(p.user.id)).toEqual([]);
  });

  it('access-control › Granting twice changes nothing', async () => {
    const { kit, adminActor, player: p } = await adminAndPlayer();
    const input = { actor: adminActor, userId: p.user.id, permission: 'character.sheet.create' };
    await kit.grant.execute(input);
    const first = await kit.grants.listForUser(p.user.id);
    kit.clock.advance(60_000);

    await kit.grant.execute(input);

    expect(await kit.grants.listForUser(p.user.id)).toEqual(first);
  });

  it('access-control › Grant to an unknown user is refused', async () => {
    const { kit, adminActor } = await adminAndPlayer();
    await expect(
      kit.grant.execute({
        actor: adminActor,
        userId: '00000000-0000-7000-8000-00000000ffff',
        permission: 'character.sheet.create',
      }),
    ).rejects.toMatchObject({ kind: 'not_found', code: 'USER_NOT_FOUND' });
  });

  it('access-control › Unknown permission cannot be granted', async () => {
    const { kit, adminActor, player: p } = await adminAndPlayer();
    await expect(
      kit.grant.execute({
        actor: adminActor,
        userId: p.user.id,
        permission: 'character.sheet.fly',
      }),
    ).rejects.toMatchObject({ kind: 'invalid', code: 'UNKNOWN_PERMISSION' });
    expect(await kit.grants.listForUser(p.user.id)).toEqual([]);
  });

  it('access-control › Permission management cannot be granted', async () => {
    const { kit, adminActor, admin, player: p } = await adminAndPlayer();
    const manage = 'identity.permission.manage';

    await expect(
      kit.grant.execute({ actor: adminActor, userId: p.user.id, permission: manage }),
    ).rejects.toMatchObject({ kind: 'invalid', code: 'PERMISSION_NOT_GRANTABLE' });
    await expect(
      kit.revoke.execute({ actor: adminActor, userId: admin.user.id, permission: manage }),
    ).rejects.toMatchObject({ code: 'PERMISSION_NOT_GRANTABLE' });
    expect(await permissionsOf(kit, p.user.id)).toEqual([]);
    expect(await permissionsOf(kit, admin.user.id)).toContain(manage);
  });

  it('access-control › User without the manage permission cannot grant', async () => {
    const { kit, player: p } = await adminAndPlayer();
    const actor = await kit.actorOf(p.user.id);

    await expect(
      kit.grant.execute({ actor, userId: p.user.id, permission: 'character.sheet.create' }),
    ).rejects.toMatchObject({ kind: 'forbidden', code: 'PERMISSION_REQUIRED' });
    // Checked before anything else, so a non-manager learns nothing about names or users.
    await expect(
      kit.grant.execute({ actor, userId: 'nobody', permission: 'nope' }),
    ).rejects.toMatchObject({ code: 'PERMISSION_REQUIRED' });
    expect(await kit.grants.listForUser(p.user.id)).toEqual([]);
  });

  it('access-control › User without the manage permission cannot list users', async () => {
    const { kit, adminActor, player: p } = await adminAndPlayer();
    for (const permission of ALL_PERMISSIONS.filter((x) => x !== 'identity.permission.manage')) {
      await kit.grant.execute({ actor: adminActor, userId: p.user.id, permission });
    }
    const actor = await kit.actorOf(p.user.id);

    await expect(kit.listUsers.execute({ actor })).rejects.toMatchObject({
      code: 'PERMISSION_REQUIRED',
    });
  });

  it('reads the manage permission from storage, not from what the caller claims', async () => {
    const { kit, player: p } = await adminAndPlayer();
    const claiming = new Actor(p.user.id, ['identity.permission.manage']);

    await expect(kit.listUsers.execute({ actor: claiming })).rejects.toMatchObject({
      code: 'PERMISSION_REQUIRED',
    });
  });

  it('lists every user by display name with their permissions', async () => {
    const { kit, adminActor } = await adminAndPlayer();

    const listed = await kit.listUsers.execute({ actor: adminActor });

    expect(listed.map((u) => [u.user.displayName, u.permissions.length])).toEqual([
      ['gm', ALL_PERMISSIONS.length],
      ['player1', 0],
    ]);
  });
});
