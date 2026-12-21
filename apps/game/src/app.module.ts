import { GrpcExceptionFilter } from '@meridian/service-kit/grpc';
import { Module, type DynamicModule } from '@nestjs/common';
import { APP_FILTER } from '@nestjs/core';
import { GameConfig, type GameEnv } from './config/game.config.js';
import { DatabaseModule } from './infrastructure/database/database.module.js';
import { CampaignsModule } from './modules/campaigns/campaigns.module.js';
import { CharactersModule } from './modules/characters/characters.module.js';

/** Composition root: typed config, infrastructure, feature modules. */
@Module({})
export class AppModule {
  static forRoot(env: GameEnv): DynamicModule {
    return {
      module: AppModule,
      imports: [
        DatabaseModule.forRootAsync({
          inject: [GameConfig],
          useFactory: (cfg: GameConfig) => ({ url: cfg.database.url }),
        }),
        CampaignsModule,
        CharactersModule,
      ],
      providers: [
        { provide: GameConfig, useValue: new GameConfig(env) },
        { provide: APP_FILTER, useClass: GrpcExceptionFilter },
      ],
      exports: [GameConfig],
      global: true,
    };
  }
}
