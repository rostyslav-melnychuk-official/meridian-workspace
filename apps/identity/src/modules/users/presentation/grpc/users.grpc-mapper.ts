import type {
  CompleteSignInResponse,
  StartSignInResponse,
  User as UserProto,
  ValidateSessionResponse,
} from '@meridian/contracts/identity/v1/identity_service';
import type { CompleteSignInResult } from '../../application/use-cases/complete-sign-in.use-case.js';
import type { StartSignInResult } from '../../application/use-cases/start-sign-in.use-case.js';
import type { ValidateSessionResult } from '../../application/use-cases/validate-session.use-case.js';
import type { User } from '../../domain/user.js';

/** Domain ↔ proto for the users RPCs. */
export const UsersGrpcMapper = {
  user(user: User): UserProto {
    return {
      id: user.id,
      displayName: user.displayName,
      email: user.email,
      ...(user.avatarUrl ? { avatarUrl: user.avatarUrl } : {}),
      lastSignedInAt: user.lastSignedInAt,
    };
  },

  startSignIn(result: StartSignInResult): StartSignInResponse {
    return { authorizationUrl: result.authorizationUrl, state: result.state };
  },

  completeSignIn(result: CompleteSignInResult): CompleteSignInResponse {
    return {
      sessionToken: result.sessionToken,
      expiresAt: result.expiresAt,
      returnTo: result.returnTo,
      user: UsersGrpcMapper.user(result.user),
    };
  },

  validateSession(result: ValidateSessionResult): ValidateSessionResponse {
    return { user: UsersGrpcMapper.user(result.user), expiresAt: result.expiresAt };
  },
};
