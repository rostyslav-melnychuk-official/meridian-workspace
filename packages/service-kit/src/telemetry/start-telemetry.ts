import { OTLPLogExporter } from '@opentelemetry/exporter-logs-otlp-proto';
import { OTLPMetricExporter } from '@opentelemetry/exporter-metrics-otlp-proto';
import { OTLPTraceExporter } from '@opentelemetry/exporter-trace-otlp-proto';
import { ExpressInstrumentation } from '@opentelemetry/instrumentation-express';
import { GrpcInstrumentation } from '@opentelemetry/instrumentation-grpc';
import { HttpInstrumentation } from '@opentelemetry/instrumentation-http';
import { NestInstrumentation } from '@opentelemetry/instrumentation-nestjs-core';
import { PgInstrumentation } from '@opentelemetry/instrumentation-pg';
import { PinoInstrumentation } from '@opentelemetry/instrumentation-pino';
import { RuntimeNodeInstrumentation } from '@opentelemetry/instrumentation-runtime-node';
import { UndiciInstrumentation } from '@opentelemetry/instrumentation-undici';
import { resourceFromAttributes } from '@opentelemetry/resources';
import { BatchLogRecordProcessor } from '@opentelemetry/sdk-logs';
import { PeriodicExportingMetricReader } from '@opentelemetry/sdk-metrics';
import { NodeSDK } from '@opentelemetry/sdk-node';
import { BatchSpanProcessor } from '@opentelemetry/sdk-trace';
import { ATTR_SERVICE_NAME } from '@opentelemetry/semantic-conventions';
import { register as registerImportHooks } from 'import-in-the-middle/register-hooks.mjs';
import type { ServiceEnv } from '../env/define-service-env.js';
import { loadEnvOrExit } from '../env/load-env-or-exit.js';
import { RedactUrlQuerySpanProcessor } from './redact-url-query.js';
import { setRunningTelemetry } from './telemetry-state.js';

const HEALTH_PATHS = new Set(['/healthz', '/readyz']);

/**
 * Starts OpenTelemetry for a service (ADR-010). Call it from the service's `src/instrumentation.ts`,
 * loaded with `node --import ./dist/instrumentation.js dist/main.js`, so the ESM loader hook is in
 * place before Nest, Express, gRPC or pg are imported; otherwise they are not instrumented.
 */
export function startTelemetry(serviceEnv: ServiceEnv): void {
  const env = loadEnvOrExit(serviceEnv);
  if (env.OTEL_SDK_DISABLED) return;

  // Synchronous ESM loader hooks (module.registerHooks, Node >= 24.11.1): instrumentations see
  // every module imported after this, with no loader thread to keep in sync.
  registerImportHooks();

  const endpoint = env.OTEL_EXPORTER_OTLP_ENDPOINT.replace(/\/+$/, '');
  const sdk = new NodeSDK({
    resource: resourceFromAttributes({
      [ATTR_SERVICE_NAME]: serviceEnv.service,
      'deployment.environment.name': env.NODE_ENV,
    }),
    // Query strings never leave the process: they can carry OAuth codes (redact-url-query.ts).
    spanProcessors: [
      new RedactUrlQuerySpanProcessor(
        new BatchSpanProcessor({
          exporter: new OTLPTraceExporter({ url: `${endpoint}/v1/traces` }),
        }),
      ),
    ],
    metricReaders: [
      new PeriodicExportingMetricReader({
        exporter: new OTLPMetricExporter({ url: `${endpoint}/v1/metrics` }),
      }),
    ],
    logRecordProcessors: [
      new BatchLogRecordProcessor({
        exporter: new OTLPLogExporter({ url: `${endpoint}/v1/logs` }),
      }),
    ],
    instrumentations: [
      new HttpInstrumentation({
        // Probes every few seconds would drown real traffic.
        ignoreIncomingRequestHook: (req) => HEALTH_PATHS.has(req.url?.split('?')[0] ?? ''),
      }),
      new UndiciInstrumentation(),
      new ExpressInstrumentation(),
      new NestInstrumentation(),
      new GrpcInstrumentation(),
      new PgInstrumentation(),
      // trace_id/span_id are added by our pino mixin (logging/trace-context.ts); this only ships
      // the log records over OTLP to Loki.
      new PinoInstrumentation({ disableLogCorrelation: true }),
      new RuntimeNodeInstrumentation(),
    ],
  });
  sdk.start();
  setRunningTelemetry(sdk);
}
