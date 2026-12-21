import type { PingResponse, UserSummary } from '@meridian/api-schemas';
import type { Actor } from '@meridian/service-kit';
import { grpcMetadataOf } from '@meridian/service-kit/grpc';
import type { Observable } from 'rxjs';
import {
  IDENTITY_SERVICE_NAME,
  type IdentityServiceClient,
} from '@meridian/contracts/identity/v1/identity_service';
import { Inject, Injectable, type OnModuleInit } from '@nestjs/common';
import type { ClientGrpc } from '@nestjs/microservices';
import { firstValueFrom, timeout } from 'rxjs';
import { GatewayConfig } from '../../config/gateway.config.js';
import {
  IdentityClient,
  type CompletedSignIn,
  type StartedSignIn,
  type UserProfile,
  type ValidatedSession,
} from './identity.client.js';
import { IdentityMapper } from './identity.mapper.js';

export const IDENTITY_GRPC = Symbol('IDENTITY_GRPC');

/**
 * identity over gRPC. Every call has the configured deadline (ADR-004). gRPC errors and timeouts
 * propagate to ProblemDetailsFilter, the one place that maps them to HTTP.
 */
@Injectable()
export class GrpcIdentityClient extends IdentityClient implements OnModuleInit {
  private identity!: IdentityServiceClient;

  constructor(
    @Inject(IDENTITY_GRPC) private readonly grpc: ClientGrpc,
    private readonly config: GatewayConfig,
  ) {
    super();
  }

  onModuleInit(): void {
    this.identity = this.grpc.getService<IdentityServiceClient>(IDENTITY_SERVICE_NAME);
  }

  async ping(): Promise<PingResponse> {
    return IdentityMapper.toPingResponse(await this.call(this.identity.ping({})));
  }

  async startSignIn(input: {
    returnTo: string;
    loginHint?: string | undefined;
  }): Promise<StartedSignIn> {
    const res = await this.call(
      this.identity.startSignIn({
        returnTo: input.returnTo,
        ...(input.loginHint ? { loginHint: input.loginHint } : {}),
      }),
    );
    return { authorizationUrl: res.authorizationUrl, state: res.state };
  }

  async completeSignIn(input: {
    state: string;
    code: string;
    iss?: string | undefined;
  }): Promise<CompletedSignIn> {
    return IdentityMapper.toCompletedSignIn(await this.call(this.identity.completeSignIn(input)));
  }

  async validateSession(sessionToken: string): Promise<ValidatedSession> {
    return IdentityMapper.toValidatedSession(
      await this.call(this.identity.validateSession({ sessionToken })),
    );
  }

  async signOut(sessionToken: string): Promise<void> {
    await this.call(this.identity.signOut({ sessionToken }));
  }

  async listUsers(actor: Actor): Promise<UserSummary[]> {
    return IdentityMapper.toUserSummaries(
      await this.call(this.identity.listUsers({}, grpcMetadataOf(actor))),
    );
  }

  async grantPermission(actor: Actor, userId: string, permission: string): Promise<void> {
    await this.call(this.identity.grantPermission({ userId, permission }, grpcMetadataOf(actor)));
  }

  async revokePermission(actor: Actor, userId: string, permission: string): Promise<void> {
    await this.call(this.identity.revokePermission({ userId, permission }, grpcMetadataOf(actor)));
  }

  async getUserProfiles(actor: Actor, userIds: readonly string[]): Promise<UserProfile[]> {
    if (userIds.length === 0) return [];
    return IdentityMapper.toUserProfiles(
      await this.call(
        this.identity.getUserProfiles({ userIds: [...userIds] }, grpcMetadataOf(actor)),
      ),
    );
  }

  /** One unary call with the configured deadline. */
  private call<T>(request: Observable<T>): Promise<T> {
    return firstValueFrom(request.pipe(timeout(this.config.grpc.deadlineMs)));
  }
}
