import {
  OAuthProvider,
  type AuthorizationRequest,
  type CodeExchange,
} from '../../application/ports/oauth-provider.js';
import { SignInFailedError } from '../../domain/errors.js';
import type { GoogleProfile } from '../../domain/google-profile.js';

/** The test user signed in when a sign-in names none (`/api/auth/google` without `as`). */
export const DEFAULT_FAKE_USER = 'player1';

const CODE_PREFIX = 'fake:';
const UNVERIFIED_PREFIX = 'unverified-';
const NAME = /^[a-z0-9][a-z0-9-]{0,39}$/;

/**
 * Signs in named test users without Google, for local development and apps/e2e (ADR-014: CI has
 * no Google credentials). Never in production: IdentityConfig refuses it there.
 *
 * The authorization URL goes straight back to the callback with `code=fake:<name>`, so the
 * browser never leaves the app. `<name>` becomes `<name>@test.meridian.local` with Google
 * subject `fake-<name>`; a name starting with `unverified-` has an unverified email.
 */
export class FakeOAuthProvider extends OAuthProvider {
  constructor(private readonly redirectUrl: string) {
    super();
  }

  authorizationUrl({ state, loginHint }: AuthorizationRequest): Promise<string> {
    const name = loginHint && NAME.test(loginHint) ? loginHint : DEFAULT_FAKE_USER;
    const url = new URL(this.redirectUrl);
    url.searchParams.set('code', `${CODE_PREFIX}${name}`);
    url.searchParams.set('state', state);
    return Promise.resolve(url.toString());
  }

  exchange({ code }: CodeExchange): Promise<GoogleProfile> {
    const name = code.startsWith(CODE_PREFIX) ? code.slice(CODE_PREFIX.length) : '';
    if (!NAME.test(name))
      return Promise.reject(new SignInFailedError('Unknown fake sign-in code.'));
    return Promise.resolve({
      subject: `fake-${name}`,
      email: `${name}@test.meridian.local`,
      emailVerified: !name.startsWith(UNVERIFIED_PREFIX),
      displayName: displayNameOf(name),
      avatarUrl: null,
    });
  }
}

/** `player1` → `Player1`, `unverified-bob` → `Unverified Bob`. */
function displayNameOf(name: string): string {
  return name
    .split('-')
    .map((w) => w.charAt(0).toUpperCase() + w.slice(1))
    .join(' ');
}
