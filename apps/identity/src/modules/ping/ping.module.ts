import { Module } from '@nestjs/common';
import { PingRepository } from './application/ports/ping.repository.js';
import { PingUseCase } from './application/use-cases/ping.use-case.js';
import { PrismaPingRepository } from './infrastructure/persistence/prisma-ping.repository.js';
import { PingGrpcController } from './presentation/grpc/ping.grpc-controller.js';

/** Walking skeleton: IdentityService.Ping reads identity's database. */
@Module({
  controllers: [PingGrpcController],
  providers: [PingUseCase, { provide: PingRepository, useClass: PrismaPingRepository }],
})
export class PingModule {}
