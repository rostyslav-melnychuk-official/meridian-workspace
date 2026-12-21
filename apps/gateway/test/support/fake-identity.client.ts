import { Metadata, status } from '@grpc/grpc-js';
import type { MeResponse, PingResponse, UserSummary } from '@meridian/api-schemas';
import type { Actor } from '@meridian/service-kit';
import { ERROR_CODE_METADATA_KEY } from '@meridian/service-kit/grpc';
import {
  IdentityClient,
  type CompletedSignIn,
  type StartedSignIn,
  type UserProfile,
  type ValidatedSession,
} from '../../src/infrastructure/identity/identity.client.js';

/** The user a sign-in gets unless the fake is told otherwise. */
export const user: MeResponse = {
  id: '0193f4a0-0000-7000-8000-000000000001',
  displayName: 'Чемпіон',
  email: 'champion@example.com',
  permissions: [],
};

/** A gRPC error as @grpc/grpc-js rejects with, carrying `meridian-error-code`. */
export function grpcError(code: status, errorCode?: string) {
  const metadata = new Metadata();
  if (errorCode) metadata.set(ERROR_CODE_METADATA_KEY, errorCode);
  return Object.assign(new Error(`${code} ${errorCode ?? ''}`), {
    code,
    details: errorCode ?? 'failed',
    metadata,
  });
}

/** identity as the gateway sees it: sign-ins for state `state-N`, sessions by token. */
export class FakeIdentityClient extends IdentityClient {
  next: () => Promise<PingResponse> = () =>
    Promise.resolve({ message: 'pong', respondedAt: '2026-12-20T10:00:00.000Z' });
  sessions = new Map<string, ValidatedSession>();
  completeError: Error | null = null;
  validations = 0;
  /** The user a sign-in with this code gets; `user` otherwise. */
  readonly usersByCode = new Map<string, MeResponse>();
  /** Calls made with an actor, as identity would receive them. */
  readonly actorCalls: { call: string; actor: Actor; args: string[] }[] = [];
  listed: UserSummary[] = [];
  manageError: Error | null = null;
  private started = 0;

  ping(): Promise<PingResponse> {
    return this.next();
  }

  startSignIn(input: { returnTo: string; loginHint?: string }): Promise<StartedSignIn> {
    this.started += 1;
    const state = `state-${this.started}`;
    const hint = input.loginHint ? `&as=${input.loginHint}` : '';
    return Promise.resolve({
      state,
      authorizationUrl: `https://accounts.google.test/auth?state=${state}&return=${encodeURIComponent(input.returnTo)}${hint}`,
    });
  }

  readonly completions: { state: string; code: string; iss?: string | undefined }[] = [];

  completeSignIn(input: {
    state: string;
    code: string;
    iss?: string | undefined;
  }): Promise<CompletedSignIn> {
    this.completions.push(input);
    if (this.completeError) return Promise.reject(this.completeError);
    const sessionToken = `token-for-${input.code}`;
    const expiresAt = new Date(Date.now() + 30 * 24 * 60 * 60 * 1000);
    const signedIn = this.usersByCode.get(input.code) ?? user;
    this.sessions.set(sessionToken, { user: signedIn, expiresAt });
    return Promise.resolve({ sessionToken, expiresAt, returnTo: '/account', user: signedIn });
  }

  validateSession(sessionToken: string): Promise<ValidatedSession> {
    this.validations += 1;
    const session = this.sessions.get(sessionToken);
    return session
      ? Promise.resolve(session)
      : Promise.reject(grpcError(status.UNAUTHENTICATED, 'NOT_AUTHENTICATED'));
  }

  signOut(sessionToken: string): Promise<void> {
    this.sessions.delete(sessionToken);
    return Promise.resolve();
  }

  listUsers(actor: Actor): Promise<UserSummary[]> {
    this.actorCalls.push({ call: 'listUsers', actor, args: [] });
    return this.manageError ? Promise.reject(this.manageError) : Promise.resolve(this.listed);
  }

  grantPermission(actor: Actor, userId: string, permission: string): Promise<void> {
    return this.change('grant', actor, userId, permission);
  }

  revokePermission(actor: Actor, userId: string, permission: string): Promise<void> {
    return this.change('revoke', actor, userId, permission);
  }

  /** Profiles of every user with a session, plus `profiles`; unknown ids are left out. */
  readonly profiles = new Map<string, UserProfile>();

  getUserProfiles(actor: Actor, userIds: readonly string[]): Promise<UserProfile[]> {
    this.actorCalls.push({ call: 'getUserProfiles', actor, args: [...userIds] });
    const known = new Map(this.profiles);
    for (const session of this.sessions.values()) {
      const { id, displayName, avatarUrl } = session.user;
      if (!known.has(id)) known.set(id, { id, displayName, ...(avatarUrl ? { avatarUrl } : {}) });
    }
    return Promise.resolve(
      [...new Set(userIds)].flatMap((id) => {
        const profile = known.get(id);
        return profile ? [profile] : [];
      }),
    );
  }

  /** Applies a grant or revoke to the user's stored session, as identity's data would change. */
  private change(call: string, actor: Actor, userId: string, permission: string): Promise<void> {
    this.actorCalls.push({ call, actor, args: [userId, permission] });
    if (this.manageError) return Promise.reject(this.manageError);
    for (const session of this.sessions.values()) {
      if (session.user.id !== userId) continue;
      const held = new Set(session.user.permissions);
      if (call === 'grant') held.add(permission);
      else held.delete(permission);
      session.user = { ...session.user, permissions: [...held] };
    }
    return Promise.resolve();
  }
}
