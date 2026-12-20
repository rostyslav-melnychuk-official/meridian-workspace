import { randomUUID } from 'node:crypto';
import type { APIRequestContext, Page } from '@playwright/test';

/**
 * Sign-in through the fake OAuth provider (identity `OAUTH_PROVIDER=fake`, e2e-testing): the
 * gateway's real sign-in route with `as=<name>` signs in `<name>@test.meridian.local` without
 * Google. Users are created on first sign-in; `unverified-…` names have an unverified email.
 */

/** A test user of its own for one test, so tests never share accounts or sessions. */
export function uniqueUser(prefix = 'hero'): string {
  return `${prefix}-${randomUUID().slice(0, 8)}`;
}

/** The address the fake provider gives `name`. */
export function emailOf(name: string): string {
  return `${name}@test.meridian.local`;
}

/** `player1` → `Player1`, `hero-1a2b` → `Hero 1a2b`, as the fake provider names users. */
export function displayNameOf(name: string): string {
  return name
    .split('-')
    .map((w) => w.charAt(0).toUpperCase() + w.slice(1))
    .join(' ');
}

/** The sign-in route, as the web app's "Sign in with Google" button opens it. */
export function signInPath(name: string, returnTo = '/'): string {
  return `/api/auth/google?${new URLSearchParams({ as: name, returnTo }).toString()}`;
}

/** Signs `name` in, in this browser page or API context; the session cookie stays in it. */
export async function signIn(target: Page | APIRequestContext, name: string, returnTo = '/') {
  if ('goto' in target) {
    await target.goto(signInPath(name, returnTo));
    return;
  }
  const res = await target.get(signInPath(name, returnTo));
  if (!res.ok()) throw new Error(`sign-in as ${name} ended with ${res.status()} at ${res.url()}`);
}

/**
 * Headers of a state-changing API call as the app sends them: the gateway refuses POST, PUT,
 * PATCH and DELETE without the app's Origin (authentication spec), and Playwright's `request`
 * sends none.
 */
export function fromTheApp(baseURL: string | undefined): Record<string, string> {
  return { origin: new URL(baseURL ?? 'http://localhost:8080').origin };
}
