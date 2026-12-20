/** How long a visitor has between starting a sign-in and coming back from the provider. */
export const SIGN_IN_ATTEMPT_TTL_MS = 10 * 60 * 1000;

export interface SignInAttempt {
  /** Random value the provider echoes back; also bound to the browser by a cookie. */
  readonly state: string;
  /** PKCE verifier for the code exchange. */
  readonly codeVerifier: string;
  /** Validated in-app path to return to. */
  readonly returnTo: string;
  readonly expiresAt: Date;
}

export function newSignInAttempt(
  state: string,
  codeVerifier: string,
  returnTo: string,
  now: Date,
): SignInAttempt {
  return {
    state,
    codeVerifier,
    returnTo,
    expiresAt: new Date(now.getTime() + SIGN_IN_ATTEMPT_TTL_MS),
  };
}

export function isAttemptExpired(attempt: SignInAttempt, now: Date): boolean {
  return now.getTime() >= attempt.expiresAt.getTime();
}
