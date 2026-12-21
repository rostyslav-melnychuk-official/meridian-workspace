import { ProblemSchema, UserListResponseSchema } from '@meridian/api-schemas';
import { ALL_PERMISSIONS } from '@meridian/permissions';
import { emailOf } from '../../fixtures/auth.js';
import { ADMIN, GM_PERMISSIONS, expect, grant, me, revoke, test } from '../../fixtures/access.js';

/** A session's permissions follow a change within the gateway's 30 s session cache. */
const WITHIN_THE_CACHE = { timeout: 35_000, intervals: [500, 1000, 2000] };

test.describe('access-control', () => {
  test("access-control › Admin's first sign-in on an empty database", async ({ admin }) => {
    // The stack's database isn't empty between runs; what the scenario guarantees is the result:
    // the user named by ADMIN_EMAIL holds every permission, with no step but signing in.
    const user = await me(admin);

    expect(user.email).toBe(emailOf(ADMIN));
    expect([...user.permissions].sort()).toEqual([...ALL_PERMISSIONS].sort());
  });

  test('access-control › Retired sheet permissions are removed', async ({ admin }) => {
    // character.sheet.* left the catalogue (ADR-020: sheet rules are relationships) and the
    // identity migration deleted their grants. Neither the admin's session nor the users list
    // shows them any more.
    const retired = (permissions: readonly string[]) =>
      permissions.filter((p) => p.startsWith('character.sheet.'));

    expect(retired((await me(admin)).permissions)).toEqual([]);
    const list = UserListResponseSchema.parse(await (await admin.get('/api/users')).json());
    expect(list.users.flatMap((u) => retired(u.permissions))).toEqual([]);
  });

  test('access-control › New user holds no permissions', async ({ player }) => {
    expect((await me(player.request)).permissions).toEqual([]);
  });

  test('access-control › Granted permission arrives without signing in again', async ({
    admin,
    player,
    baseURL,
  }) => {
    // The player's session is in use (and cached) before the grant.
    expect((await me(player.request)).permissions).toEqual([]);

    expect((await grant(admin, baseURL, player.id, 'activity.history.read')).status()).toBe(204);

    await expect
      .poll(async () => (await me(player.request)).permissions, WITHIN_THE_CACHE)
      .toEqual(['activity.history.read']);
  });

  test('access-control › Revoked permission stops working without signing in again', async ({
    admin,
    gm,
    baseURL,
  }) => {
    expect((await me(gm.request)).permissions).toEqual([...GM_PERMISSIONS]);

    expect((await revoke(admin, baseURL, gm.id, 'game.campaign.create')).status()).toBe(204);

    await expect.poll(async () => (await me(gm.request)).permissions, WITHIN_THE_CACHE).toEqual([]);
  });

  test('access-control › Granting twice changes nothing', async ({ admin, player, baseURL }) => {
    expect((await grant(admin, baseURL, player.id, 'game.campaign.create')).status()).toBe(204);
    expect((await grant(admin, baseURL, player.id, 'game.campaign.create')).status()).toBe(204);

    const list = UserListResponseSchema.parse(await (await admin.get('/api/users')).json());
    expect(list.users.find((u) => u.id === player.id)?.permissions).toEqual([
      'game.campaign.create',
    ]);
  });

  test('access-control › User without the manage permission cannot grant', async ({
    gm,
    baseURL,
  }) => {
    // Even a GM can't hand out permissions, not even to themselves.
    const res = await grant(gm.request, baseURL, gm.id, 'activity.history.read');

    expect(res.status()).toBe(403);
    expect(ProblemSchema.parse(await res.json())).toMatchObject({ code: 'PERMISSION_REQUIRED' });
    expect((await me(gm.request)).permissions).toEqual([...GM_PERMISSIONS]);
  });

  test('access-control › User without the manage permission cannot list users', async ({
    player,
  }) => {
    const res = await player.request.get('/api/users');

    expect(res.status()).toBe(403);
    expect(ProblemSchema.parse(await res.json())).toMatchObject({ code: 'PERMISSION_REQUIRED' });
  });

  test('access-control › Permission management cannot be granted', async ({
    admin,
    player,
    baseURL,
  }) => {
    const granted = await grant(admin, baseURL, player.id, 'identity.permission.manage');
    expect(granted.status()).toBe(400);
    expect(ProblemSchema.parse(await granted.json())).toMatchObject({
      code: 'PERMISSION_NOT_GRANTABLE',
    });
    expect((await me(player.request)).permissions).toEqual([]);

    // Nor taken from the admin in the app.
    const adminId = (await me(admin)).id;
    const revoked = await revoke(admin, baseURL, adminId, 'identity.permission.manage');
    expect(revoked.status()).toBe(400);
    expect((await me(admin)).permissions).toContain('identity.permission.manage');
  });

  test('access-control › Unknown permission cannot be granted', async ({
    admin,
    player,
    baseURL,
  }) => {
    const res = await grant(admin, baseURL, player.id, 'game.campaign.fly');

    expect(res.status()).toBe(400);
    expect(ProblemSchema.parse(await res.json())).toMatchObject({ code: 'UNKNOWN_PERMISSION' });
  });

  test('access-control › Grant to an unknown user is refused', async ({ admin, baseURL }) => {
    const res = await grant(
      admin,
      baseURL,
      '00000000-0000-4000-8000-000000000000',
      'game.campaign.create',
    );

    expect(res.status()).toBe(404);
    expect(ProblemSchema.parse(await res.json())).toMatchObject({ code: 'USER_NOT_FOUND' });
  });
});
