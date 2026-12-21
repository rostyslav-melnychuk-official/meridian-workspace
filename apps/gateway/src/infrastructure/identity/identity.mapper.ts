import type { MeResponse, PingResponse, UserSummary } from '@meridian/api-schemas';
import type {
  CompleteSignInResponse,
  GetUserProfilesResponse,
  PingResponse as PingResponseProto,
  ListUsersResponse,
  User as UserProto,
  ValidateSessionResponse,
} from '@meridian/contracts/identity/v1/identity_service';
import { knownPermissions } from '@meridian/permissions';
import type { CompletedSignIn, UserProfile, ValidatedSession } from './identity.client.js';

/**
 * A proto `repeated` field as received. proto-loader leaves an empty one out (undefined), whatever
 * the generated type says, so read every repeated field through this.
 */
function repeated<T>(list: readonly T[] | undefined): readonly T[] {
  return list ?? [];
}

/** proto ↔ REST contract. Proto types never reach controllers. */
export const IdentityMapper = {
  toPingResponse(res: PingResponseProto): PingResponse {
    if (!res.respondedAt) throw new Error('identity Ping response has no responded_at');
    return { message: res.message, respondedAt: res.respondedAt.toISOString() };
  },

  toMe(user: UserProto | undefined): MeResponse {
    if (!user) throw new Error('identity response has no user');
    return {
      id: user.id,
      displayName: user.displayName,
      email: user.email,
      ...(user.avatarUrl ? { avatarUrl: user.avatarUrl } : {}),
      // Unknown names are dropped (ADR-019).
      permissions: knownPermissions(repeated(user.permissions)),
    };
  },

  toUserSummary(user: UserProto): UserSummary {
    if (!user.lastSignedInAt) throw new Error('identity user has no last_signed_in_at');
    return {
      ...IdentityMapper.toMe(user),
      permissions: knownPermissions(repeated(user.permissions)),
      lastSignedInAt: user.lastSignedInAt.toISOString(),
    };
  },

  toUserSummaries(res: ListUsersResponse): UserSummary[] {
    return repeated(res.users).map((u) => IdentityMapper.toUserSummary(u));
  },

  toUserProfiles(res: GetUserProfilesResponse): UserProfile[] {
    return repeated(res.profiles).map((p) => ({
      id: p.id,
      displayName: p.displayName,
      ...(p.avatarUrl ? { avatarUrl: p.avatarUrl } : {}),
    }));
  },

  toCompletedSignIn(res: CompleteSignInResponse): CompletedSignIn {
    if (!res.expiresAt) throw new Error('identity CompleteSignIn response has no expires_at');
    return {
      sessionToken: res.sessionToken,
      expiresAt: res.expiresAt,
      returnTo: res.returnTo,
      user: IdentityMapper.toMe(res.user),
    };
  },

  toValidatedSession(res: ValidateSessionResponse): ValidatedSession {
    if (!res.expiresAt) throw new Error('identity ValidateSession response has no expires_at');
    return { user: IdentityMapper.toMe(res.user), expiresAt: res.expiresAt };
  },
};
