import { z } from 'zod';

/** `GET /api/me`: the signed-in user. 401 `NOT_AUTHENTICATED` when signed out. */
export const MeResponseSchema = z
  .object({
    id: z.uuid(),
    displayName: z.string(),
    email: z.email(),
    /** Google profile picture, when there is one. */
    avatarUrl: z.url().optional(),
    /**
     * What the user may do (ADR-019): permission names from `@meridian/permissions`. Plain strings
     * on the wire; the web app drops names it doesn't know. Access is only this list: there is no
     * admin flag. Defaults to none for a gateway that predates access control.
     */
    permissions: z.array(z.string()).default([]),
  })
  .meta({ id: 'Me' });

export type MeResponse = z.infer<typeof MeResponseSchema>;

/**
 * Why a sign-in failed. The gateway redirects to `/sign-in?error=<code>` and the sign-in screen
 * shows a message per code.
 */
export const SignInErrorCodeSchema = z.enum([
  /** The visitor cancelled or denied Google's consent screen. */
  'SIGN_IN_CANCELLED',
  /** The sign-in took longer than 10 minutes or was already used. */
  'SIGN_IN_EXPIRED',
  /** Google says the account's email isn't verified. */
  'EMAIL_NOT_VERIFIED',
  /** Anything else: another browser's callback, a refused code, a service down. */
  'SIGN_IN_FAILED',
]);

export type SignInErrorCode = z.infer<typeof SignInErrorCodeSchema>;
