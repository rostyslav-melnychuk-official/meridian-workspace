import type { Permission } from '@meridian/permissions';
import { Clock, IdGenerator } from '@meridian/service-kit';
import { Injectable, Logger } from '@nestjs/common';
import { AdminEmail } from '../../domain/admin-email.js';
import { EmailNotVerifiedError, SignInExpiredError } from '../../domain/errors.js';
import { missingAdminGrants, permissionsOf } from '../../domain/permission-grant.js';
import { Session } from '../../domain/session.js';
import { isAttemptExpired } from '../../domain/sign-in-attempt.js';
import { User } from '../../domain/user.js';
import { OAuthProvider } from '../ports/oauth-provider.js';
import { PermissionGrantRepository } from '../ports/permission-grant.repository.js';
import { SignInStore } from '../ports/sign-in.store.js';
import { TokenGenerator } from '../ports/token-generator.js';
import { UserRepository } from '../ports/user.repository.js';

export interface CompleteSignInInput {
  state: string;
  code: string;
  /** The redirect's `iss` parameter, when the provider sent one. */
  issuer?: string | undefined;
}

export interface CompleteSignInResult {
  /** The secret for the cookie. Never log it. */
  sessionToken: string;
  expiresAt: Date;
  returnTo: string;
  user: User;
  permissions: Permission[];
}

/**
 * Finishes a sign-in: the attempt is used up first (so a replayed callback fails), then the code
 * is exchanged, the user is created or refreshed, and a session starts. When the user is the
 * `ADMIN_EMAIL` admin, admin setup gives them every permission they lack in the same write, so the
 * admin's first sign-in on an empty database is enough (access-control spec).
 */
@Injectable()
export class CompleteSignInUseCase {
  private readonly logger = new Logger(CompleteSignInUseCase.name);

  constructor(
    private readonly signIns: SignInStore,
    private readonly users: UserRepository,
    private readonly grants: PermissionGrantRepository,
    private readonly adminEmail: AdminEmail,
    private readonly provider: OAuthProvider,
    private readonly tokens: TokenGenerator,
    private readonly ids: IdGenerator,
    private readonly clock: Clock,
  ) {}

  async execute({ state, code, issuer }: CompleteSignInInput): Promise<CompleteSignInResult> {
    const attempt = await this.signIns.takeAttempt(state);
    if (!attempt || isAttemptExpired(attempt, this.clock.now())) throw new SignInExpiredError();

    const profile = await this.provider.exchange({
      code,
      state,
      codeVerifier: attempt.codeVerifier,
      issuer,
    });
    if (!profile.emailVerified) throw new EmailNotVerifiedError();

    const now = this.clock.now();
    const existing = await this.users.findByGoogleSubject(profile.subject);
    const user = existing
      ? existing.signedIn(profile, now)
      : User.register(this.ids.next(), profile, now);
    const sessionToken = this.tokens.newToken();
    const session = Session.start(this.ids.next(), user.id, this.tokens.hash(sessionToken), now);
    const held = existing ? await this.grants.listForUser(user.id) : [];
    const adminGrants = this.adminEmail.matches(user.email)
      ? missingAdminGrants(user.id, permissionsOf(held), now)
      : [];
    await this.signIns.completeSignIn(user, session, now, adminGrants);

    this.logger.log(
      { userId: user.id, newUser: !existing, adminGrantsAdded: adminGrants.length },
      'signed in',
    );
    return {
      sessionToken,
      expiresAt: session.expiresAt,
      returnTo: attempt.returnTo,
      user,
      permissions: permissionsOf([...held, ...adminGrants]),
    };
  }
}
