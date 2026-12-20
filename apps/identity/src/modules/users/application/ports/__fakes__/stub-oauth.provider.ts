import { SignInFailedError } from '../../../domain/errors.js';
import type { GoogleProfile } from '../../../domain/google-profile.js';
import { OAuthProvider, type AuthorizationRequest, type CodeExchange } from '../oauth-provider.js';

/**
 * Test double for use cases: the code is the key of a profile set up by the test. Unknown codes
 * fail as a provider refusal would.
 */
export class StubOAuthProvider extends OAuthProvider {
  readonly profiles = new Map<string, GoogleProfile>();
  readonly exchanges: CodeExchange[] = [];

  authorizationUrl({ state, loginHint }: AuthorizationRequest): Promise<string> {
    const hint = loginHint ? `&login_hint=${encodeURIComponent(loginHint)}` : '';
    return Promise.resolve(`https://provider.test/authorize?state=${state}${hint}`);
  }

  exchange(exchange: CodeExchange): Promise<GoogleProfile> {
    this.exchanges.push(exchange);
    const profile = this.profiles.get(exchange.code);
    return profile ? Promise.resolve(profile) : Promise.reject(new SignInFailedError());
  }
}
