import { z } from 'zod';
import { coreEnv, otelEnv } from './catalogue.js';
import { describeEnvVar, type EnvShape, type EnvVarInfo } from './env-var.js';

const SERVICE_ENV = Symbol.for('meridian.service-env');

type FullShape<S extends EnvShape> = typeof coreEnv & typeof otelEnv & S;

/** One service's environment: its name, the variables it reads, and their schema. */
export interface ServiceEnv<S extends EnvShape = EnvShape> {
  readonly [SERVICE_ENV]: true;
  /** Service name: used as the OpenTelemetry service.name and in docs/env.md. */
  readonly service: string;
  readonly shape: FullShape<S>;
  readonly schema: z.ZodObject<FullShape<S>>;
  /**
   * Description, secret flag, default… of each variable, computed when the env is defined. Kept
   * as plain data on the object, so tools that load the service's env.ts as a separate module
   * instance (the env CLI, through tsx) still see it.
   */
  readonly variables: readonly EnvVarInfo[];
  /** Rules across variables (e.g. "no fake provider in production"), run after the schema. */
  // Method syntax on purpose: a ServiceEnv<{…}> stays assignable to ServiceEnv<EnvShape>.
  check?(values: z.output<z.ZodObject<FullShape<S>>>): readonly EnvProblem[];
}

/** A problem with one variable, as reported at startup. Never contains the value. */
export interface EnvProblem {
  variable: string;
  message: string;
}

/** Cross-variable rules of a service's env: returns the problems found, empty when none. */
export type EnvCheck<S extends EnvShape = EnvShape> = (
  values: z.output<z.ZodObject<S>>,
) => readonly EnvProblem[];

/** Values every service has, whatever else its env declares. */
export type CoreEnvValues = z.output<z.ZodObject<typeof coreEnv & typeof otelEnv>>;

/** The parsed, typed values of a service's environment. */
export type EnvValues<E extends ServiceEnv> = z.output<E['schema']> & CoreEnvValues;

/**
 * Declares a service's environment from catalogue groups and its own variables (ADR-014).
 * Core and OpenTelemetry variables are always included.
 */
export function defineServiceEnv<S extends EnvShape>(
  service: string,
  shape: S,
  options: { check?: EnvCheck<FullShape<S>> } = {},
): ServiceEnv<S> {
  const full = { ...coreEnv, ...otelEnv, ...shape } as FullShape<S>;
  const variables = Object.entries(full).map(([name, schema]) => {
    if (!/^[A-Z][A-Z0-9_]*$/.test(name)) throw new Error(`Invalid env variable name: ${name}`);
    return describeEnvVar(name, schema);
  });
  return {
    [SERVICE_ENV]: true,
    service,
    shape: full,
    schema: z.object(full),
    variables,
    ...(options.check ? { check: options.check } : {}),
  };
}

export function isServiceEnv(value: unknown): value is ServiceEnv {
  return typeof value === 'object' && value !== null && SERVICE_ENV in value;
}

export function describeServiceEnv(env: ServiceEnv): readonly EnvVarInfo[] {
  return env.variables;
}

/** Thrown when the environment is missing or invalid. The message never contains values. */
export class EnvValidationError extends Error {
  constructor(
    readonly service: string,
    readonly problems: readonly { variable: string; message: string }[],
  ) {
    super(
      `Invalid environment for ${service}:\n` +
        problems.map((p) => `  - ${p.variable}: ${p.message}`).join('\n'),
    );
    this.name = 'EnvValidationError';
  }
}

/**
 * Parses the environment once, at startup. Throws `EnvValidationError` listing every problem;
 * values are never echoed, so secrets can't leak through the error.
 */
export function loadEnv<E extends ServiceEnv>(
  env: E,
  source: Record<string, string | undefined>,
): EnvValues<E> {
  const input: Record<string, string | undefined> = {};
  for (const name of Object.keys(env.shape)) {
    // An empty value (`DATABASE_URL=` in a .env file) counts as not set.
    const value = source[name];
    input[name] = value === '' ? undefined : value;
  }
  const result = env.schema.safeParse(input, { reportInput: false });
  if (result.success) {
    const problems = env.check ? [...env.check(result.data)] : [];
    if (problems.length === 0) return result.data as EnvValues<E>;
    throw new EnvValidationError(env.service, problems);
  }

  const problems = result.error.issues.map((issue) => {
    const variable = String(issue.path[0] ?? '(root)');
    const missing = issue.code === 'invalid_type' && input[variable] === undefined;
    return { variable, message: missing ? 'required but not set' : issue.message };
  });
  problems.sort((a, b) => a.variable.localeCompare(b.variable));
  throw new EnvValidationError(env.service, problems);
}

const REDACTED = '[redacted]';

/** A copy of the values that is safe to log or print: secrets replaced. */
export function redactEnv(
  env: ServiceEnv,
  values: Record<string, unknown>,
): Record<string, unknown> {
  const secrets = new Set(env.variables.filter((v) => v.secret).map((v) => v.name));
  return Object.fromEntries(
    Object.entries(values).map(([name, value]) => [
      name,
      secrets.has(name) && value !== undefined ? REDACTED : value,
    ]),
  );
}

/** Loads from `process.env`. The only place in Meridian that reads it (ADR-014). */
export function loadProcessEnv<E extends ServiceEnv>(env: E): EnvValues<E> {
  // eslint-disable-next-line no-restricted-properties -- this is the config boundary
  return loadEnv(env, process.env);
}
