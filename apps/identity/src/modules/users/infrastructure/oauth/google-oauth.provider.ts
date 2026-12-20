import { Logger } from '@nestjs/common';
import * as oidc from 'openid-client';
import {
  OAuthProvider,
  type AuthorizationRequest,
  type CodeExchange,
} from '../../application/ports/oauth-provider.js';
import { SignInFailedError } from '../../domain/errors.js';
import type { GoogleProfile } from '../../domain/google-profile.js';

export interface GoogleOAuthOptions {
  clientId: string;
  clientSecret: string;
  /** The gateway's callback, exactly as registered in the Google Cloud Console. */
  redirectUrl: string;
  /** Google by default; tests point it at a local issuer. */
  issuerUrl?: string;
  /** Tests only: lets the local issuer run over plain HTTP. */
  allowInsecureIssuer?: boolean;
}

const GOOGLE_ISSUER = 'https://accounts.google.com';
const SCOPE = 'openid email profile';

/**
 * Google sign-in over OpenID Connect (ADR-008): discovery, PKCE (S256), the code exchange and the
 * ID token checks (issuer, audience, signature, expiry) are done by `openid-client`. Every
 * failure becomes `SignInFailedError`; codes, tokens and emails are never logged.
 */
export class GoogleOAuthProvider extends OAuthProvider {
  private readonly logger = new Logger(GoogleOAuthProvider.name);
  private config: Promise<oidc.Configuration> | undefined;

  constructor(private readonly options: GoogleOAuthOptions) {
    super();
  }

  async authorizationUrl({
    state,
    codeVerifier,
    loginHint,
  }: AuthorizationRequest): Promise<string> {
    const config = await this.configuration();
    const params: Record<string, string> = {
      redirect_uri: this.options.redirectUrl,
      scope: SCOPE,
      state,
      code_challenge: await oidc.calculatePKCECodeChallenge(codeVerifier),
      code_challenge_method: 'S256',
      // Lets someone with several Google accounts pick the right one.
      prompt: 'select_account',
    };
    if (loginHint) params.login_hint = loginHint;
    return oidc.buildAuthorizationUrl(config, params).toString();
  }

  async exchange({ code, state, codeVerifier, issuer }: CodeExchange): Promise<GoogleProfile> {
    const config = await this.configuration();
    const callback = new URL(this.options.redirectUrl);
    callback.searchParams.set('code', code);
    callback.searchParams.set('state', state);
    // Google sends `iss` and advertises it, so openid-client requires it and checks it is Google.
    if (issuer) callback.searchParams.set('iss', issuer);
    let claims: oidc.IDToken | undefined;
    try {
      const tokens = await oidc.authorizationCodeGrant(config, callback, {
        pkceCodeVerifier: codeVerifier,
        expectedState: state,
        idTokenExpected: true,
      });
      claims = tokens.claims();
    } catch (error) {
      this.logger.warn({ error: describe(error) }, 'Google refused the sign-in');
      throw new SignInFailedError();
    }
    if (!claims) throw new SignInFailedError('Google sent no ID token.');
    return toProfile(claims);
  }

  /** Google's OpenID configuration, fetched once; fetched again after a failure. */
  private configuration(): Promise<oidc.Configuration> {
    this.config ??= oidc
      .discovery(
        new URL(this.options.issuerUrl ?? GOOGLE_ISSUER),
        this.options.clientId,
        this.options.clientSecret,
        undefined,
        this.options.allowInsecureIssuer
          ? // eslint-disable-next-line @typescript-eslint/no-deprecated -- tests' local issuer only
            { execute: [oidc.allowInsecureRequests] }
          : undefined,
      )
      .catch((error: unknown) => {
        this.config = undefined;
        this.logger.error({ error: describe(error) }, 'Google OpenID discovery failed');
        throw new SignInFailedError('Google sign-in is unavailable.');
      });
    return this.config;
  }
}

function toProfile(claims: oidc.IDToken): GoogleProfile {
  const email = typeof claims.email === 'string' ? claims.email : '';
  if (!email) throw new SignInFailedError('Google sent no email.');
  const name = typeof claims.name === 'string' && claims.name.trim() ? claims.name : email;
  return {
    subject: claims.sub,
    email,
    emailVerified: claims.email_verified === true,
    displayName: name,
    avatarUrl: typeof claims.picture === 'string' ? claims.picture : null,
  };
}

/** Error name and message only: the library's errors can carry the response body. */
function describe(error: unknown): string {
  return error instanceof Error ? `${error.name}: ${error.message}` : 'unknown error';
}
