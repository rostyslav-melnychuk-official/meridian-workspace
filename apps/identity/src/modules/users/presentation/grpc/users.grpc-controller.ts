import {
  IDENTITY_SERVICE_NAME,
  type CompleteSignInRequest,
  type CompleteSignInResponse,
  type IdentityServiceController,
  type SignOutRequest,
  type SignOutResponse,
  type StartSignInRequest,
  type StartSignInResponse,
  type ValidateSessionRequest,
  type ValidateSessionResponse,
} from '@meridian/contracts/identity/v1/identity_service';
import { Controller } from '@nestjs/common';
import { GrpcMethod } from '@nestjs/microservices';
import { CompleteSignInUseCase } from '../../application/use-cases/complete-sign-in.use-case.js';
import { SignOutUseCase } from '../../application/use-cases/sign-out.use-case.js';
import { StartSignInUseCase } from '../../application/use-cases/start-sign-in.use-case.js';
import { ValidateSessionUseCase } from '../../application/use-cases/validate-session.use-case.js';
import { UsersGrpcMapper } from './users.grpc-mapper.js';

type UsersRpcs = Pick<
  IdentityServiceController,
  'startSignIn' | 'completeSignIn' | 'validateSession' | 'signOut'
>;

/**
 * Sign-in and session RPCs. All internal: called by the gateway only, no actor. Requests carry
 * session tokens and OAuth codes, so nothing here logs a request.
 */
@Controller()
export class UsersGrpcController implements UsersRpcs {
  constructor(
    private readonly startSignInUseCase: StartSignInUseCase,
    private readonly completeSignInUseCase: CompleteSignInUseCase,
    private readonly validateSessionUseCase: ValidateSessionUseCase,
    private readonly signOutUseCase: SignOutUseCase,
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
}
