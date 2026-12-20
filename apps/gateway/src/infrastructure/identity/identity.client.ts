import type { MeResponse, PingResponse } from '@meridian/api-schemas';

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
}
