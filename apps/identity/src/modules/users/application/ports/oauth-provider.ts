import type { GoogleProfile } from '../../domain/google-profile.js';

export interface AuthorizationRequest {
  readonly state: string;
  readonly codeVerifier: string;
  /** Account to suggest; the fake provider signs in this test user. */
  readonly loginHint?: string | undefined;
}

export interface CodeExchange {
  readonly code: string;
  readonly state: string;
  readonly codeVerifier: string;
  /** The redirect's `iss` parameter (RFC 9207), passed on as the provider sent it. */
  readonly issuer?: string | undefined;
}

/**
 * The identity provider (Google in production, a fake for local development and e2e). Adapters
 * translate their own errors into `SignInFailedError`.
 */
export abstract class OAuthProvider {
  /** Where to send the browser to sign in. */
  abstract authorizationUrl(request: AuthorizationRequest): Promise<string>;

  /** Trades the code from the redirect for the person's profile. */
  abstract exchange(exchange: CodeExchange): Promise<GoogleProfile>;
}
