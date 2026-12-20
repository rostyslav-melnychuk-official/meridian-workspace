import type { IncomingMessage } from 'node:http';
import { LoggerModule, type Params } from 'nestjs-pino';
import { stdTimeFunctions, type DestinationStream } from 'pino';
import type { Options } from 'pino-http';
import type { CoreEnvValues } from '../env/define-service-env.js';
import { traceContextMixin } from './trace-context.js';

const HEALTH_PATHS = new Set(['/healthz', '/readyz']);

/** Headers that carry credentials. Never logged (backend-architecture §7). */
export const REDACTED_LOG_PATHS = [
  'req.headers.authorization',
  'req.headers.cookie',
  'res.headers["set-cookie"]',
];

export function loggerParams(
  service: string,
  env: Pick<CoreEnvValues, 'LOG_LEVEL'>,
  stream?: DestinationStream,
): Params {
  const options: Options = {
    level: env.LOG_LEVEL,
    base: { service },
    timestamp: stdTimeFunctions.isoTime,
    formatters: { level: (label) => ({ level: label }) },
    mixin: traceContextMixin,
    redact: { paths: REDACTED_LOG_PATHS, censor: '[redacted]' },
    autoLogging: {
      ignore: (req: IncomingMessage) => HEALTH_PATHS.has(req.url?.split('?')[0] ?? ''),
    },
  };
  return { pinoHttp: stream ? [options, stream] : options };
}

/** JSON logs to stdout through nestjs-pino; OpenTelemetry also ships them over OTLP. */
export function createLoggerModule(
  service: string,
  env: Pick<CoreEnvValues, 'LOG_LEVEL'>,
  stream?: DestinationStream,
) {
  return LoggerModule.forRoot(loggerParams(service, env, stream));
}
