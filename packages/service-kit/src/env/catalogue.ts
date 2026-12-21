import { z } from 'zod';
import { envVar } from './env-var.js';

const port = () => z.coerce.number().int().min(1).max(65_535);

/**
 * Every variable used by more than one service, defined once (ADR-014). Services pick these through
 * the groups below and add their own variables in `src/config/env.ts`. Never redefine one of these
 * in a service with a different type.
 */
export const catalogue = {
  NODE_ENV: envVar(z.enum(['development', 'test', 'production']).default('production'), {
    description:
      'Runtime mode. Fake providers are refused in production, so an unset value means production.',
    example: 'development',
  }),
  LOG_LEVEL: envVar(z.enum(['fatal', 'error', 'warn', 'info', 'debug', 'trace']).default('info'), {
    description: 'Lowest pino log level written to stdout and OTLP.',
    example: 'debug',
  }),
  HTTP_PORT: envVar(port().default(3000), {
    description:
      'Port of the service HTTP server: /healthz and /readyz on every service, plus the REST API on gateway.',
    example: '3000',
  }),
  SHUTDOWN_TIMEOUT_MS: envVar(z.coerce.number().int().positive().default(10_000), {
    description: 'After SIGTERM, how long in-flight work may take before the process is stopped.',
    example: '10000',
  }),
  OTEL_EXPORTER_OTLP_ENDPOINT: envVar(z.url(), {
    description:
      'OTLP/HTTP endpoint for traces, logs and metrics: the collector in production, otel-lgtm locally.',
    example: 'http://otel-collector:4318',
  }),
  OTEL_SDK_DISABLED: envVar(z.stringbool().default(false), {
    description: 'Turns OpenTelemetry off, e.g. to run a service without a collector.',
    example: 'false',
  }),
  DATABASE_URL: envVar(z.url(), {
    description: "Postgres URL of this service's own database and role (ADR-007).",
    secret: true,
    example: 'postgresql://identity:change-me@postgres:5432/identity',
  }),
  KAFKA_BROKERS: envVar(z.string().min(1), {
    description: 'Comma-separated Kafka bootstrap servers (host:port).',
    example: 'kafka:9092',
  }),
  GRPC_PORT: envVar(port().default(50051), {
    description: 'Port this service serves gRPC on.',
    example: '50051',
  }),
  GRPC_DEADLINE_MS: envVar(z.coerce.number().int().positive().default(2000), {
    description: 'Deadline for each outgoing gRPC call (ADR-004).',
    example: '2000',
  }),
} as const;

const grpcUrl = {
  identity: envVar(z.string().min(1), {
    description: 'host:port of the identity gRPC server.',
    example: 'identity:50051',
  }),
  game: envVar(z.string().min(1), {
    description: 'host:port of the game gRPC server (campaigns, characters; ADR-020).',
    example: 'game:50051',
  }),
  activity: envVar(z.string().min(1), {
    description: 'host:port of the activity gRPC server.',
    example: 'activity:50051',
  }),
} as const;

export type GrpcServiceName = keyof typeof grpcUrl;

/**
 * Included in every service by `defineServiceEnv`: runtime mode, logging, shutdown, and the HTTP port
 * (every service serves /healthz and /readyz over HTTP, ADR-003).
 */
export const coreEnv = {
  NODE_ENV: catalogue.NODE_ENV,
  LOG_LEVEL: catalogue.LOG_LEVEL,
  SHUTDOWN_TIMEOUT_MS: catalogue.SHUTDOWN_TIMEOUT_MS,
  HTTP_PORT: catalogue.HTTP_PORT,
} as const;

/** Included in every service by `defineServiceEnv`. */
export const otelEnv = {
  OTEL_EXPORTER_OTLP_ENDPOINT: catalogue.OTEL_EXPORTER_OTLP_ENDPOINT,
  OTEL_SDK_DISABLED: catalogue.OTEL_SDK_DISABLED,
} as const;

export const databaseEnv = { DATABASE_URL: catalogue.DATABASE_URL } as const;

export const kafkaEnv = { KAFKA_BROKERS: catalogue.KAFKA_BROKERS } as const;

export const grpcServerEnv = { GRPC_PORT: catalogue.GRPC_PORT } as const;

/** `<SERVICE>_GRPC_URL` plus the shared call deadline, for a service that calls `service`. */
export function grpcClientEnv<S extends GrpcServiceName>(service: S) {
  const name = `${service.toUpperCase()}_GRPC_URL` as `${Uppercase<S>}_GRPC_URL`;
  return {
    [name]: grpcUrl[service],
    GRPC_DEADLINE_MS: catalogue.GRPC_DEADLINE_MS,
  } as { [K in `${Uppercase<S>}_GRPC_URL`]: (typeof grpcUrl)[S] } & {
    GRPC_DEADLINE_MS: typeof catalogue.GRPC_DEADLINE_MS;
  };
}
