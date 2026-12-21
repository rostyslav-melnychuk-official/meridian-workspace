import { Module, type DynamicModule } from '@nestjs/common';
import { APP_FILTER, APP_GUARD, APP_INTERCEPTOR, APP_PIPE } from '@nestjs/core';
import { ZodSerializerInterceptor, ZodValidationPipe } from 'nestjs-zod';
import { GatewayConfig, type GatewayEnv } from './config/gateway.config.js';
import { GameClientModule } from './infrastructure/game/game-client.module.js';
import { IdentityClientModule } from './infrastructure/identity/identity-client.module.js';
import { AuthModule } from './modules/auth/auth.module.js';
import { CampaignsModule } from './modules/campaigns/campaigns.module.js';
import { SheetsModule } from './modules/sheets/sheets.module.js';
import { PingModule } from './modules/ping/ping.module.js';
import { UsersModule } from './modules/users/users.module.js';
import { OriginGuard } from './presentation/http/auth/origin.guard.js';
import { PermissionGuard } from './presentation/http/auth/require-permission.js';
import { SessionCache } from './presentation/http/auth/session-cache.js';
import { SessionGuard } from './presentation/http/auth/session.guard.js';
import { ProblemDetailsFilter } from './presentation/http/problem-details.filter.js';

/**
 * Composition root: typed config, Zod validation and serialization, problem+json, gRPC clients,
 * and the guards every /api route passes: Origin check first, then the session, then any
 * `@RequirePermission` shortcut.
 */
@Module({})
export class AppModule {
  static forRoot(env: GatewayEnv): DynamicModule {
    return {
      module: AppModule,
      global: true,
      imports: [
        IdentityClientModule,
        GameClientModule,
        AuthModule,
        PingModule,
        UsersModule,
        CampaignsModule,
        SheetsModule,
      ],
      providers: [
        { provide: GatewayConfig, useValue: new GatewayConfig(env) },
        { provide: APP_PIPE, useClass: ZodValidationPipe },
        { provide: APP_INTERCEPTOR, useClass: ZodSerializerInterceptor },
        { provide: APP_FILTER, useClass: ProblemDetailsFilter },
        { provide: APP_GUARD, useClass: OriginGuard },
        { provide: APP_GUARD, useClass: SessionGuard },
        { provide: APP_GUARD, useClass: PermissionGuard },
        SessionCache,
      ],
      exports: [GatewayConfig, SessionCache],
    };
  }
}
