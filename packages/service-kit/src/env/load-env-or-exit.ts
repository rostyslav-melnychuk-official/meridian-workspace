import {
  EnvValidationError,
  loadProcessEnv,
  type EnvValues,
  type ServiceEnv,
} from './define-service-env.js';

/**
 * Loads the service's env from `process.env`, or writes one fatal JSON log line and exits with
 * code 1 (fail fast, ADR-014). The line names the variables and problems, never their values.
 *
 * It writes JSON by hand rather than with pino: this runs from `instrumentation.ts` before the
 * OpenTelemetry loader hook is in place, and importing pino here would keep it from being
 * instrumented (no log records over OTLP).
 */
export function loadEnvOrExit<E extends ServiceEnv>(serviceEnv: E): EnvValues<E> {
  try {
    return loadProcessEnv(serviceEnv);
  } catch (error) {
    if (!(error instanceof EnvValidationError)) throw error;
    const line = {
      level: 'fatal',
      time: new Date().toISOString(),
      service: serviceEnv.service,
      problems: error.problems,
      msg: `invalid environment: ${error.problems.map((p) => p.variable).join(', ')}`,
    };
    process.stdout.write(`${JSON.stringify(line)}\n`);
    process.exit(1);
  }
}
