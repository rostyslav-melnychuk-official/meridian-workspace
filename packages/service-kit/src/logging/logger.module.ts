import type { IncomingMessage } from 'node:http';
import { LoggerModule, type Params } from 'nestjs-pino';
import { stdTimeFunctions, type DestinationStream } from 'pino';
import type { Options } from 'pino-http';
import type { CoreEnvValues } from '../env/define-service-env.js';
import { traceContextMixin } from './trace-context.js';

const HEALTH_PATHS = new Set(['/healthz', '/readyz']);

/**
 * Headers that carry credentials, or a URL that may hold one: `Referer` from the `/join/<code>`
 * invite page, and `Location` of the sign-in redirects (the provider URL with the OAuth `state`,
 * and the return target, which may be an invite link). Never logged (backend-architecture §7).
 */
export const REDACTED_LOG_PATHS = [
  'req.headers.authorization',
  'req.headers.cookie',
  'req.headers.referer',
  'res.headers["set-cookie"]',
  'res.headers.location',
];

/** The serialized request as pino-http logs it (`req` key). */
interface SerializedRequest {
  url?: string;
  query?: unknown;
  [key: string]: unknown;
}

/**
 * Request logs keep the path, never the query: it can carry secrets such as the OAuth `code` and
 * `state` of the sign-in callback (the traces drop it too, see redact-url-query.ts).
 */
export function withoutQuery(req: SerializedRequest): SerializedRequest {
  const { query: _query, ...rest } = req;
  const url = typeof req.url === 'string' ? req.url.split(/[?#]/)[0] : req.url;
  return { ...rest, url };
}

/**
 * The request as logged: path without query, plus `clientIp`, the visitor's address. That is
 * Express's `req.ip`, which honours `X-Forwarded-For` from proxies the service trusts (the gateway
 * trusts `edge`, ADR-011). `remoteAddress` stays the socket peer, so the two can be compared.
 */
export function serializeRequest(req: SerializedRequest): SerializedRequest {
  // pino-std-serializers keeps the original request on a non-enumerable `raw`.
  const ip = (req.raw as { ip?: unknown } | undefined)?.ip;
  const logged = withoutQuery(req);
  return typeof ip === 'string' && ip !== '' ? { ...logged, clientIp: ip } : logged;
}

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
    serializers: { req: serializeRequest },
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
