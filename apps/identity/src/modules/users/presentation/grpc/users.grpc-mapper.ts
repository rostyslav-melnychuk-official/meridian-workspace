import type {
  CompleteSignInResponse,
  GetUserProfilesResponse,
  ListUsersResponse,
  StartSignInResponse,
  User as UserProto,
  ValidateSessionResponse,
} from '@meridian/contracts/identity/v1/identity_service';
import type { Permission } from '@meridian/permissions';
import type { CompleteSignInResult } from '../../application/use-cases/complete-sign-in.use-case.js';
import type { UserWithPermissions } from '../../application/use-cases/list-users.use-case.js';
import type { StartSignInResult } from '../../application/use-cases/start-sign-in.use-case.js';
import type { ValidateSessionResult } from '../../application/use-cases/validate-session.use-case.js';
import type { User } from '../../domain/user.js';

/** Domain ↔ proto for the users RPCs. */
export const UsersGrpcMapper = {
  /** Only what any signed-in user may see: never email or permissions. */
  userProfiles(users: readonly User[]): GetUserProfilesResponse {
    return {
      profiles: users.map((user) => ({
        id: user.id,
        displayName: user.displayName,
        ...(user.avatarUrl ? { avatarUrl: user.avatarUrl } : {}),
      })),
    };
  },

  user(user: User, permissions: readonly Permission[]): UserProto {
    return {
      id: user.id,
      displayName: user.displayName,
      email: user.email,
      ...(user.avatarUrl ? { avatarUrl: user.avatarUrl } : {}),
      lastSignedInAt: user.lastSignedInAt,
      permissions: [...permissions],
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
      user: UsersGrpcMapper.user(result.user, result.permissions),
    };
  },

  validateSession(result: ValidateSessionResult): ValidateSessionResponse {
    return {
      user: UsersGrpcMapper.user(result.user, result.permissions),
      expiresAt: result.expiresAt,
    };
  },

  listUsers(result: readonly UserWithPermissions[]): ListUsersResponse {
    return { users: result.map((u) => UsersGrpcMapper.user(u.user, u.permissions)) };
  },
};
