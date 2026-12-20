import { Global, Module, type DynamicModule } from '@nestjs/common';
import type { DestinationStream } from 'pino';
import type { CoreEnvValues } from '../env/define-service-env.js';
import { HealthModule } from '../health/health.module.js';
import { IdGenerator, UuidV7IdGenerator } from '../ids/id-generator.js';
import { createLoggerModule } from '../logging/logger.module.js';
import { Clock, SystemClock } from '../time/clock.js';

/**
 * What every service gets from the kit: JSON logging, /healthz and /readyz, and the Clock and
 * IdGenerator ports. Added by `createServiceApp`; services don't import it themselves.
 */
@Global()
@Module({})
export class ServiceKitModule {
  static forRoot(
    service: string,
    env: CoreEnvValues,
    logStream?: DestinationStream,
  ): DynamicModule {
    return {
      module: ServiceKitModule,
      imports: [createLoggerModule(service, env, logStream), HealthModule],
      providers: [
        { provide: Clock, useClass: SystemClock },
        { provide: IdGenerator, useClass: UuidV7IdGenerator },
      ],
      exports: [Clock, IdGenerator],
    };
  }
}
