import type { MeResponse, PingResponse, UserSummary } from '@meridian/api-schemas';
import type { Actor } from '@meridian/service-kit';

export interface StartedSignIn {
  authorizationUrl: string;
  state: string;
}

export interface CompletedSignIn {
  /** Secret: goes only into the session cookie. */
  sessionToken: string;
  expiresAt: Date;
  returnTo: string;
  user: MeResponse;
}

/** What any signed-in user may see about another user: never an email. */
export interface UserProfile {
  id: string;
  displayName: string;
  avatarUrl?: string;
}

export interface ValidatedSession {
  user: MeResponse;
  expiresAt: Date;
}

/**
 * The gateway's view of identity, in REST contract types. Controllers depend on this; the gRPC
 * adapter implements it, and entry-point tests replace it with a fake.
 */
export abstract class IdentityClient {
  abstract ping(): Promise<PingResponse>;
  abstract startSignIn(input: {
    returnTo: string;
    loginHint?: string | undefined;
  }): Promise<StartedSignIn>;
  /** `iss`: the provider redirect's issuer parameter (RFC 9207), passed on untouched. */
  abstract completeSignIn(input: {
    state: string;
    code: string;
    iss?: string | undefined;
  }): Promise<CompletedSignIn>;
  /** Rejects with gRPC UNAUTHENTICATED / NOT_AUTHENTICATED when the session isn't valid. */
  abstract validateSession(sessionToken: string): Promise<ValidatedSession>;
  abstract signOut(sessionToken: string): Promise<void>;

  /** Every user with their permissions. Rejects with PERMISSION_REQUIRED for non-managers. */
  abstract listUsers(actor: Actor): Promise<UserSummary[]>;
  /** Idempotent. Rejects with PERMISSION_REQUIRED, UNKNOWN_PERMISSION, PERMISSION_NOT_GRANTABLE or USER_NOT_FOUND. */
  abstract grantPermission(actor: Actor, userId: string, permission: string): Promise<void>;
  /** Idempotent; the same errors as `grantPermission`. */
  abstract revokePermission(actor: Actor, userId: string, permission: string): Promise<void>;
  /** Profiles of the given users, once each; unknown ids are left out. Any signed-in caller. */
  abstract getUserProfiles(actor: Actor, userIds: readonly string[]): Promise<UserProfile[]>;
}
