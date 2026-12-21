import { DomainError } from '@meridian/service-kit';

/** No valid session: unknown, ended or expired. */
export class NotAuthenticatedError extends DomainError {
  constructor() {
    super('unauthenticated', 'NOT_AUTHENTICATED', 'Sign in to continue.');
  }
}

/** The sign-in attempt is unknown, was already used, or is older than 10 minutes. */
export class SignInExpiredError extends DomainError {
  constructor() {
    super('precondition', 'SIGN_IN_EXPIRED', 'The sign-in expired. Start again.');
  }
}

/** The provider refused the sign-in (bad code, mismatched state, provider error). */
export class SignInFailedError extends DomainError {
  constructor(reason = 'The sign-in failed.') {
    super('unauthenticated', 'SIGN_IN_FAILED', reason);
  }
}

/** Google doesn't vouch for the account's email, so it can't be used. */
export class EmailNotVerifiedError extends DomainError {
  constructor() {
    super('forbidden', 'EMAIL_NOT_VERIFIED', 'This Google account has no verified email.');
  }
}

/** The name isn't in the permission catalogue. */
export class UnknownPermissionError extends DomainError {
  constructor(name: string) {
    super('invalid', 'UNKNOWN_PERMISSION', `There is no permission called ${name}.`);
  }
}

/** The permission can't be granted or revoked in the app: only ADMIN_EMAIL gives it. */
export class PermissionNotGrantableError extends DomainError {
  constructor(permission: string) {
    super(
      'invalid',
      'PERMISSION_NOT_GRANTABLE',
      `${permission} can't be granted or revoked in the app.`,
    );
  }
}

/** No user has that id. */
export class UserNotFoundError extends DomainError {
  constructor() {
    super('not_found', 'USER_NOT_FOUND', 'There is no such user.');
  }
}

/**
 * The Google account already belongs to a user: another sign-in of the same account (a second tab,
 * a double click) registered it first. Sign-in retries as that user.
 */
export class UserAlreadyRegisteredError extends DomainError {
  constructor() {
    super('conflict', 'USER_ALREADY_REGISTERED', 'This Google account is already registered.');
  }
}

/** More user ids than one profile lookup allows. */
export class TooManyUserIdsError extends DomainError {
  constructor(max: number) {
    super('invalid', 'VALIDATION_FAILED', `Ask for at most ${max.toString()} users at once.`);
  }
}
