import {
  IdentityServiceControllerMethods,
  type IdentityServiceController,
  type PingResponse,
} from '@meridian/contracts/identity/v1/identity_service';
import { Controller } from '@nestjs/common';
import { PingUseCase } from '../../application/use-cases/ping.use-case.js';
import { PingGrpcMapper } from './ping.grpc-mapper.js';

@Controller()
@IdentityServiceControllerMethods()
export class PingGrpcController implements IdentityServiceController {
  constructor(private readonly pingUseCase: PingUseCase) {}

  /** Internal check called by the gateway: no actor needed. */
  async ping(): Promise<PingResponse> {
    return PingGrpcMapper.toProto(await this.pingUseCase.execute());
  }
}
