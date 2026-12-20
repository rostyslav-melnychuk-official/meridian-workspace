import type { MeResponse, PingResponse } from '@meridian/api-schemas';
import type {
  CompleteSignInResponse,
  PingResponse as PingResponseProto,
  User as UserProto,
  ValidateSessionResponse,
} from '@meridian/contracts/identity/v1/identity_service';
import type { CompletedSignIn, ValidatedSession } from './identity.client.js';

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
    };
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
