import { protoFile, protoRoot } from '@meridian/contracts';
import { MERIDIAN_GAME_V1_PACKAGE_NAME } from '@meridian/contracts/game/v1/campaign_service';
import { Global, Module } from '@nestjs/common';
import { ClientsModule, Transport } from '@nestjs/microservices';
import { GatewayConfig } from '../../config/gateway.config.js';
import { CharacterClient } from './character.client.js';
import { GameClient } from './game.client.js';
import { GrpcCharacterClient } from './grpc-character.client.js';
import { GAME_GRPC, GrpcGameClient } from './grpc-game.client.js';

/** The gRPC connection to game. Exports only the GameClient and CharacterClient ports. */
@Global()
@Module({
  imports: [
    ClientsModule.registerAsync([
      {
        name: GAME_GRPC,
        inject: [GatewayConfig],
        useFactory: (config: GatewayConfig) => ({
          transport: Transport.GRPC,
          options: {
            package: MERIDIAN_GAME_V1_PACKAGE_NAME,
            protoPath: [
              protoFile('meridian/game/v1/campaign_service.proto'),
              protoFile('meridian/game/v1/character_service.proto'),
            ],
            url: config.game.grpcUrl,
            loader: { includeDirs: [protoRoot] },
          },
        }),
      },
    ]),
  ],
  providers: [
    { provide: GameClient, useClass: GrpcGameClient },
    { provide: CharacterClient, useClass: GrpcCharacterClient },
  ],
  exports: [GameClient, CharacterClient],
})
export class GameClientModule {}
