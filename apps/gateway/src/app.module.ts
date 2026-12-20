import { Module, type DynamicModule } from '@nestjs/common';
import { APP_FILTER, APP_INTERCEPTOR, APP_PIPE } from '@nestjs/core';
import { ZodSerializerInterceptor, ZodValidationPipe } from 'nestjs-zod';
import { GatewayConfig, type GatewayEnv } from './config/gateway.config.js';
import { IdentityClientModule } from './infrastructure/identity/identity-client.module.js';
import { PingModule } from './modules/ping/ping.module.js';
import { ProblemDetailsFilter } from './presentation/http/problem-details.filter.js';

/** Composition root: typed config, Zod validation and serialization, problem+json, gRPC clients. */
@Module({})
export class AppModule {
  static forRoot(env: GatewayEnv): DynamicModule {
    return {
      module: AppModule,
      global: true,
      imports: [IdentityClientModule, PingModule],
      providers: [
        { provide: GatewayConfig, useValue: new GatewayConfig(env) },
        { provide: APP_PIPE, useClass: ZodValidationPipe },
        { provide: APP_INTERCEPTOR, useClass: ZodSerializerInterceptor },
        { provide: APP_FILTER, useClass: ProblemDetailsFilter },
      ],
      exports: [GatewayConfig],
    };
  }
}
