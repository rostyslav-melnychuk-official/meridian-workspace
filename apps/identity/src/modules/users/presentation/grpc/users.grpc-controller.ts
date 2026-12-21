import type { Metadata } from '@grpc/grpc-js';
import {
  IDENTITY_SERVICE_NAME,
  type CompleteSignInRequest,
  type CompleteSignInResponse,
  type GetUserProfilesRequest,
  type GetUserProfilesResponse,
  type GrantPermissionRequest,
  type GrantPermissionResponse,
  type IdentityServiceController,
  type ListUsersRequest,
  type ListUsersResponse,
  type RevokePermissionRequest,
  type RevokePermissionResponse,
  type SignOutRequest,
  type SignOutResponse,
  type StartSignInRequest,
  type StartSignInResponse,
  type ValidateSessionRequest,
  type ValidateSessionResponse,
} from '@meridian/contracts/identity/v1/identity_service';
import { actorFromMetadata } from '@meridian/service-kit/grpc';
import { Controller } from '@nestjs/common';
import { GrpcMethod } from '@nestjs/microservices';
import { CompleteSignInUseCase } from '../../application/use-cases/complete-sign-in.use-case.js';
import { GetUserProfilesUseCase } from '../../application/use-cases/get-user-profiles.use-case.js';
import { GrantPermissionUseCase } from '../../application/use-cases/grant-permission.use-case.js';
import { ListUsersUseCase } from '../../application/use-cases/list-users.use-case.js';
import { RevokePermissionUseCase } from '../../application/use-cases/revoke-permission.use-case.js';
import { SignOutUseCase } from '../../application/use-cases/sign-out.use-case.js';
import { StartSignInUseCase } from '../../application/use-cases/start-sign-in.use-case.js';
import { ValidateSessionUseCase } from '../../application/use-cases/validate-session.use-case.js';
import { UsersGrpcMapper } from './users.grpc-mapper.js';

type UsersRpcs = Pick<
  IdentityServiceController,
  | 'startSignIn'
  | 'completeSignIn'
  | 'validateSession'
  | 'signOut'
  | 'listUsers'
  | 'grantPermission'
  | 'revokePermission'
  | 'getUserProfiles'
>;

/**
 * Sign-in and session RPCs (internal: called by the gateway only, no actor) and permission
 * management RPCs (need the actor in metadata). Requests carry session tokens and OAuth codes, so
 * nothing here logs a request.
 */
@Controller()
export class UsersGrpcController implements UsersRpcs {
  constructor(
    private readonly startSignInUseCase: StartSignInUseCase,
    private readonly completeSignInUseCase: CompleteSignInUseCase,
    private readonly validateSessionUseCase: ValidateSessionUseCase,
    private readonly signOutUseCase: SignOutUseCase,
    private readonly listUsersUseCase: ListUsersUseCase,
    private readonly grantPermissionUseCase: GrantPermissionUseCase,
    private readonly revokePermissionUseCase: RevokePermissionUseCase,
    private readonly getUserProfilesUseCase: GetUserProfilesUseCase,
  ) {}

  @GrpcMethod(IDENTITY_SERVICE_NAME, 'startSignIn')
  async startSignIn(req: StartSignInRequest): Promise<StartSignInResponse> {
    return UsersGrpcMapper.startSignIn(
      await this.startSignInUseCase.execute({ returnTo: req.returnTo, loginHint: req.loginHint }),
    );
  }

  @GrpcMethod(IDENTITY_SERVICE_NAME, 'completeSignIn')
  async completeSignIn(req: CompleteSignInRequest): Promise<CompleteSignInResponse> {
    return UsersGrpcMapper.completeSignIn(
      await this.completeSignInUseCase.execute({
        state: req.state,
        code: req.code,
        issuer: req.iss,
      }),
    );
  }

  @GrpcMethod(IDENTITY_SERVICE_NAME, 'validateSession')
  async validateSession(req: ValidateSessionRequest): Promise<ValidateSessionResponse> {
    return UsersGrpcMapper.validateSession(
      await this.validateSessionUseCase.execute({ sessionToken: req.sessionToken }),
    );
  }

  @GrpcMethod(IDENTITY_SERVICE_NAME, 'signOut')
  async signOut(req: SignOutRequest): Promise<SignOutResponse> {
    await this.signOutUseCase.execute({ sessionToken: req.sessionToken });
    return {};
  }

  @GrpcMethod(IDENTITY_SERVICE_NAME, 'listUsers')
  async listUsers(_req: ListUsersRequest, metadata: Metadata): Promise<ListUsersResponse> {
    const actor = actorFromMetadata(metadata);
    return UsersGrpcMapper.listUsers(await this.listUsersUseCase.execute({ actor }));
  }

  @GrpcMethod(IDENTITY_SERVICE_NAME, 'grantPermission')
  async grantPermission(
    req: GrantPermissionRequest,
    metadata: Metadata,
  ): Promise<GrantPermissionResponse> {
    const actor = actorFromMetadata(metadata);
    await this.grantPermissionUseCase.execute({
      actor,
      userId: req.userId,
      permission: req.permission,
    });
    return {};
  }

  @GrpcMethod(IDENTITY_SERVICE_NAME, 'revokePermission')
  async revokePermission(
    req: RevokePermissionRequest,
    metadata: Metadata,
  ): Promise<RevokePermissionResponse> {
    const actor = actorFromMetadata(metadata);
    await this.revokePermissionUseCase.execute({
      actor,
      userId: req.userId,
      permission: req.permission,
    });
    return {};
  }

  @GrpcMethod(IDENTITY_SERVICE_NAME, 'getUserProfiles')
  async getUserProfiles(
    req: GetUserProfilesRequest,
    metadata: Metadata,
  ): Promise<GetUserProfilesResponse> {
    const actor = actorFromMetadata(metadata);
    return UsersGrpcMapper.userProfiles(
      await this.getUserProfilesUseCase.execute({ actor, userIds: req.userIds }),
    );
  }
}
