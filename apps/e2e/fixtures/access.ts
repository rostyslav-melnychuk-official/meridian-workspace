import { MeResponseSchema } from '@meridian/api-schemas';
import type { Permission } from '@meridian/permissions';
import { test as base, expect, type APIRequestContext } from '@playwright/test';
import { fromTheApp, signIn, uniqueUser } from './auth.js';

/**
 * Access control (ADR-019) in system tests. The e2e stack sets `ADMIN_EMAIL` to the fake
 * provider's `admin` user, so `admin` holds every permission after signing in. Other users start
 * with none; tests that need some get them from `admin` through the public API, like the GM would
 * on the Users screen.
 */

/** The test user named by `ADMIN_EMAIL` in the e2e stack. Shared: never revoke its permissions. */
export const ADMIN = 'admin';

/**
 * What a GM is given in phase 1: creating campaigns and everything about character sheets. In
 * catalogue order, as `/api/me` lists them.
 */
export const GM_PERMISSIONS = [
  'game.campaign.create',
  'character.sheet.create',
  'character.sheet.assign',
  'character.sheet.update',
  'character.sheet.delete',
] as const satisfies readonly Permission[];

/** The signed-in user of `request`, as `/api/me` returns it. */
export async function me(request: APIRequestContext) {
  const res = await request.get('/api/me');
  expect(res.status()).toBe(200);
  return MeResponseSchema.parse(await res.json());
}

export function permissionPath(userId: string, permission: string): string {
  return `/api/users/${userId}/permissions/${encodeURIComponent(permission)}`;
}

/** Grants `permission` to `userId` as the user signed in to `request` (normally `admin`). */
export async function grant(
  request: APIRequestContext,
  baseURL: string | undefined,
  userId: string,
  permission: string,
) {
  return request.put(permissionPath(userId, permission), { headers: fromTheApp(baseURL) });
}

/** Revokes `permission` from `userId` as the user signed in to `request`. */
export async function revoke(
  request: APIRequestContext,
  baseURL: string | undefined,
  userId: string,
  permission: string,
) {
  return request.delete(permissionPath(userId, permission), { headers: fromTheApp(baseURL) });
}

/** A test user of its own, with the request context they are signed in to. */
export interface TestUser {
  name: string;
  id: string;
  request: APIRequestContext;
}

interface AccessFixtures {
  /** An API context signed in as `admin`. */
  admin: APIRequestContext;
  /** A new user holding `GM_PERMISSIONS`, granted by `admin`; `request` is signed in after the grant. */
  gm: TestUser;
  /** A new user without permissions. */
  player: TestUser;
}

export const test = base.extend<AccessFixtures>({
  admin: async ({ playwright, baseURL }, use) => {
    const request = await playwright.request.newContext({ baseURL });
    await signIn(request, ADMIN);
    await use(request);
    await request.dispose();
  },
  player: async ({ playwright, baseURL }, use) => {
    const request = await playwright.request.newContext({ baseURL });
    const name = uniqueUser('player');
    await signIn(request, name);
    await use({ name, id: (await me(request)).id, request });
    await request.dispose();
  },
  gm: async ({ playwright, baseURL, admin }, use) => {
    const request = await playwright.request.newContext({ baseURL });
    const name = uniqueUser('gm');
    // A user exists once they have signed in; grants go to existing users only.
    await signIn(request, name);
    const { id } = await me(request);
    for (const permission of GM_PERMISSIONS) {
      expect((await grant(admin, baseURL, id, permission)).status()).toBe(204);
    }
    // A new session, so nothing cached from before the grants is in the way.
    await signIn(request, name);
    await use({ name, id, request });
    await request.dispose();
  },
});

export { expect };
