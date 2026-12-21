import type { Permission } from '@meridian/permissions';
import { Clock, IdGenerator } from '@meridian/service-kit';
import { Injectable, Logger } from '@nestjs/common';
import { AdminEmail } from '../../domain/admin-email.js';
import {
  EmailNotVerifiedError,
  SignInExpiredError,
  UserAlreadyRegisteredError,
} from '../../domain/errors.js';
import type { GoogleProfile } from '../../domain/google-profile.js';
import {
  missingAdminGrants,
  permissionsOf,
  type PermissionGrant,
} from '../../domain/permission-grant.js';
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
    let signedIn: SignedIn;
    try {
      signedIn = await this.store(profile, now, existing);
    } catch (err) {
      // Two first sign-ins of one Google account at once (two tabs, a double click): the other one
      // registered the user first, so this one signs in as that user. Once is enough: the user
      // exists now.
      if (existing || !(err instanceof UserAlreadyRegisteredError)) throw err;
      const registered = await this.users.findByGoogleSubject(profile.subject);
      if (!registered) throw err;
      signedIn = await this.store(profile, now, registered);
    }
    const { user, session, sessionToken, held, adminGrants } = signedIn;

    this.logger.log(
      { userId: user.id, newUser: !signedIn.existed, adminGrantsAdded: adminGrants.length },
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

  /** Saves the user (new or refreshed), a new session and any missing admin grants. */
  private async store(profile: GoogleProfile, now: Date, existing: User | null): Promise<SignedIn> {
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
    return { user, session, sessionToken, held, adminGrants, existed: existing !== null };
  }
}

interface SignedIn {
  user: User;
  session: Session;
  sessionToken: string;
  held: PermissionGrant[];
  adminGrants: PermissionGrant[];
  existed: boolean;
}
