import { GrpcExceptionFilter } from '@meridian/service-kit/grpc';
import { Module, type DynamicModule } from '@nestjs/common';
import { APP_FILTER } from '@nestjs/core';
import { IdentityConfig, type IdentityEnv } from './config/identity.config.js';
import { DatabaseModule } from './infrastructure/database/database.module.js';
import { PingModule } from './modules/ping/ping.module.js';
import { OAuthModule } from './modules/users/infrastructure/oauth/oauth.module.js';
import { UsersModule } from './modules/users/users.module.js';

/** Composition root: typed config, infrastructure, feature modules. */
@Module({})
export class AppModule {
  static forRoot(env: IdentityEnv): DynamicModule {
    return {
      module: AppModule,
      imports: [
        DatabaseModule.forRootAsync({
          inject: [IdentityConfig],
          useFactory: (cfg: IdentityConfig) => ({ url: cfg.database.url }),
        }),
        OAuthModule.forRootAsync({
          inject: [IdentityConfig],
          useFactory: (cfg: IdentityConfig) => cfg.oauth,
        }),
        PingModule,
        UsersModule,
      ],
      providers: [
        { provide: IdentityConfig, useValue: new IdentityConfig(env) },
        { provide: APP_FILTER, useClass: GrpcExceptionFilter },
      ],
      exports: [IdentityConfig],
      global: true,
    };
  }
}
