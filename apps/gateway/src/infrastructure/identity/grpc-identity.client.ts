import type { PingResponse } from '@meridian/api-schemas';
import {
  IDENTITY_SERVICE_NAME,
  type IdentityServiceClient,
} from '@meridian/contracts/identity/v1/identity_service';
import { Inject, Injectable, type OnModuleInit } from '@nestjs/common';
import type { ClientGrpc } from '@nestjs/microservices';
import { firstValueFrom, timeout } from 'rxjs';
import { GatewayConfig } from '../../config/gateway.config.js';
import { IdentityClient } from './identity.client.js';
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
    const res = await firstValueFrom(
      this.identity.ping({}).pipe(timeout(this.config.grpc.deadlineMs)),
    );
    return IdentityMapper.toPingResponse(res);
  }
}
