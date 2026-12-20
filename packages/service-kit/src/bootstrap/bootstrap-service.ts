import {
  Logger as NestLogger,
  Module,
  type DynamicModule,
  type INestApplication,
  type Type,
} from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import { Logger } from 'nestjs-pino';
import type { DestinationStream } from 'pino';
import { redactEnv, type EnvValues, type ServiceEnv } from '../env/define-service-env.js';
import { loadEnvOrExit } from '../env/load-env-or-exit.js';
import { shutdownTelemetry } from '../telemetry/telemetry-state.js';
import { ServiceKitModule } from './service-kit.module.js';

export interface ServiceAppOptions<E extends ServiceEnv> {
  /**
   * The service's root module, built from its typed env, e.g. `(env) => AppModule.forRoot(env)`.
   * That is where the service maps env to its own config class.
   */
  appModule: (env: EnvValues<E>) => DynamicModule | Type;
  /**
   * Called before the app starts listening: attach transports (`app.connectMicroservice(...)` for
   * gRPC), set the gateway's global prefix, and similar.
   */
  configure?: (app: INestApplication, env: EnvValues<E>) => void | Promise<void>;
  /** Tests only: where JSON logs go instead of stdout. */
  logStream?: DestinationStream;
}

/**
 * Builds the Nest app with the kit around the service's module, without listening. Tests use it
 * directly with an explicit env; `bootstrapService` uses it with `process.env`.
 */
export async function createServiceApp<E extends ServiceEnv>(
  serviceEnv: E,
  env: EnvValues<E>,
  options: ServiceAppOptions<E>,
): Promise<INestApplication> {
  const app = await NestFactory.create(serviceRootModule(serviceEnv, env, options), {
    bufferLogs: true,
  });
  return finishServiceApp(app, env, options);
}

/** The kit around the service's module. Shared with `createTestServiceApp` (testing). */
export function serviceRootModule<E extends ServiceEnv>(
  serviceEnv: E,
  env: EnvValues<E>,
  options: ServiceAppOptions<E>,
): Type {
  @Module({
    imports: [
      ServiceKitModule.forRoot(serviceEnv.service, env, options.logStream),
      options.appModule(env),
    ],
  })
  class ServiceRootModule {}
  return ServiceRootModule;
}

/** Logging through nestjs-pino, then the service's own `configure`. */
export async function finishServiceApp<E extends ServiceEnv>(
  app: INestApplication,
  env: EnvValues<E>,
  options: ServiceAppOptions<E>,
): Promise<INestApplication> {
  app.useLogger(app.get(Logger));
  await options.configure?.(app, env);
  return app;
}

/**
 * Starts a service: parses env (fail fast), builds the app, starts its microservices and HTTP
 * server, and shuts down gracefully on SIGTERM/SIGINT within SHUTDOWN_TIMEOUT_MS (ADR-013).
 * Call `startTelemetry` first, from `instrumentation.ts` loaded with `node --import`.
 */
export async function bootstrapService<E extends ServiceEnv>(
  serviceEnv: E,
  options: ServiceAppOptions<E>,
): Promise<INestApplication> {
  const env = loadEnvOrExit(serviceEnv);
  const app = await createServiceApp(serviceEnv, env, options);
  // A Nest Logger with a context, like services use: nestjs-pino's root Logger would take the
  // message argument as the context.
  const logger = new NestLogger('ServiceBootstrap');

  logger.log({ config: redactEnv(serviceEnv, env) }, `starting ${serviceEnv.service}`);
  await app.startAllMicroservices();
  await app.listen(env.HTTP_PORT);
  logger.log({ httpPort: env.HTTP_PORT }, `${serviceEnv.service} started`);

  handleShutdownSignals(app, logger, env.SHUTDOWN_TIMEOUT_MS);
  return app;
}

function handleShutdownSignals(app: INestApplication, logger: NestLogger, timeoutMs: number): void {
  let stopping = false;
  const stop = (signal: NodeJS.Signals) => {
    if (stopping) return;
    stopping = true;
    logger.log({ signal, timeoutMs }, 'shutting down');

    const deadline = setTimeout(() => {
      logger.error({ timeoutMs }, 'shutdown timed out, exiting');
      process.exit(1);
    }, timeoutMs);
    deadline.unref();

    // app.close() runs the lifecycle hooks: /readyz turns 503, consumers stop, connections close.
    app
      .close()
      .then(() => {
        logger.log('stopped');
      })
      .then(shutdownTelemetry)
      .then(
        () => process.exit(0),
        (err: unknown) => {
          logger.error({ err }, 'shutdown failed');
          process.exit(1);
        },
      );
  };
  process.once('SIGTERM', stop);
  process.once('SIGINT', stop);
}
