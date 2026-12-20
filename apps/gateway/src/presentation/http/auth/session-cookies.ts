import type { CookieOptions, Request, Response } from 'express';

/** The session cookie: an opaque token, HttpOnly, SameSite=Lax (ADR-008). */
export const SESSION_COOKIE = 'meridian_session';

/** Binds a sign-in to the browser that started it: holds the sign-in's `state` for 10 minutes. */
export const SIGN_IN_COOKIE = 'meridian_sign_in';
export const SIGN_IN_COOKIE_PATH = '/api/auth';
const SIGN_IN_COOKIE_MAX_AGE_MS = 10 * 60 * 1000;

function base(secure: boolean, path: string): CookieOptions {
  return { httpOnly: true, sameSite: 'lax', secure, path };
}

export function setSessionCookie(
  res: Response,
  token: string,
  expiresAt: Date,
  secure: boolean,
  now: Date,
): void {
  res.cookie(SESSION_COOKIE, token, {
    ...base(secure, '/'),
    maxAge: Math.max(0, expiresAt.getTime() - now.getTime()),
  });
}

export function clearSessionCookie(res: Response, secure: boolean): void {
  res.clearCookie(SESSION_COOKIE, base(secure, '/'));
}

export function setSignInCookie(res: Response, state: string, secure: boolean): void {
  res.cookie(SIGN_IN_COOKIE, state, {
    ...base(secure, SIGN_IN_COOKIE_PATH),
    maxAge: SIGN_IN_COOKIE_MAX_AGE_MS,
  });
}

export function clearSignInCookie(res: Response, secure: boolean): void {
  res.clearCookie(SIGN_IN_COOKIE, base(secure, SIGN_IN_COOKIE_PATH));
}

export function readCookie(req: Request, name: string): string | undefined {
  const value = (req.cookies as Record<string, unknown> | undefined)?.[name];
  return typeof value === 'string' && value !== '' ? value : undefined;
}
