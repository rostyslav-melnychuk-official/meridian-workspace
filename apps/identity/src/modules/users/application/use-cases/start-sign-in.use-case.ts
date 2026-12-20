import { Clock } from '@meridian/service-kit';
import { Injectable, Logger } from '@nestjs/common';
import { safeReturnTo } from '../../domain/return-to.js';
import { newSignInAttempt } from '../../domain/sign-in-attempt.js';
import { OAuthProvider } from '../ports/oauth-provider.js';
import { SignInStore } from '../ports/sign-in.store.js';
import { TokenGenerator } from '../ports/token-generator.js';

export interface StartSignInInput {
  returnTo?: string | undefined;
  loginHint?: string | undefined;
}

export interface StartSignInResult {
  authorizationUrl: string;
  state: string;
}

/** Begins a sign-in: remembers where to return and sends the browser to the provider. */
@Injectable()
export class StartSignInUseCase {
  private readonly logger = new Logger(StartSignInUseCase.name);

  constructor(
    private readonly signIns: SignInStore,
    private readonly provider: OAuthProvider,
    private readonly tokens: TokenGenerator,
    private readonly clock: Clock,
  ) {}

  async execute({ returnTo, loginHint }: StartSignInInput): Promise<StartSignInResult> {
    const now = this.clock.now();
    await this.signIns.deleteExpiredAttempts(now);
    const attempt = newSignInAttempt(
      this.tokens.newToken(),
      this.tokens.newToken(),
      safeReturnTo(returnTo),
      now,
    );
    await this.signIns.saveAttempt(attempt);
    const authorizationUrl = await this.provider.authorizationUrl({
      state: attempt.state,
      codeVerifier: attempt.codeVerifier,
      loginHint,
    });
    this.logger.log('sign-in started');
    return { authorizationUrl, state: attempt.state };
  }
}
