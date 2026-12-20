import {
  IDENTITY_SERVICE_NAME,
  type IdentityServiceController,
  type PingResponse,
} from '@meridian/contracts/identity/v1/identity_service';
import { Controller } from '@nestjs/common';
import { GrpcMethod } from '@nestjs/microservices';
import { PingUseCase } from '../../application/use-cases/ping.use-case.js';
import { PingGrpcMapper } from './ping.grpc-mapper.js';

// IdentityService's RPCs live in several modules, so each controller registers its own methods
// with @GrpcMethod (the generated @IdentityServiceControllerMethods() expects all of them).
@Controller()
export class PingGrpcController implements Pick<IdentityServiceController, 'ping'> {
  constructor(private readonly pingUseCase: PingUseCase) {}

  /** Internal check called by the gateway: no actor needed. */
  @GrpcMethod(IDENTITY_SERVICE_NAME, 'ping')
  async ping(): Promise<PingResponse> {
    return PingGrpcMapper.toProto(await this.pingUseCase.execute());
  }
}
