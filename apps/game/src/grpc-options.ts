import { protoFile, protoRoot } from '@meridian/contracts';
import { MERIDIAN_GAME_V1_PACKAGE_NAME } from '@meridian/contracts/game/v1/campaign_service';
import { Transport, type GrpcOptions } from '@nestjs/microservices';

/** The gRPC server game serves meridian.game.v1 on (ADR-004, ADR-020). */
export function gameGrpcOptions(port: number): GrpcOptions {
  return {
    transport: Transport.GRPC,
    options: {
      package: MERIDIAN_GAME_V1_PACKAGE_NAME,
      protoPath: [
        protoFile('meridian/game/v1/campaign_service.proto'),
        protoFile('meridian/game/v1/character_service.proto'),
      ],
      url: `0.0.0.0:${port}`,
      loader: { includeDirs: [protoRoot] },
    },
  };
}
