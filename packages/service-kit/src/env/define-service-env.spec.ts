import { describe, expect, it } from 'vitest';
import { z } from 'zod';
import { databaseEnv, grpcClientEnv, kafkaEnv } from './catalogue.js';
import {
  defineServiceEnv,
  describeServiceEnv,
  EnvValidationError,
  loadEnv,
  redactEnv,
} from './define-service-env.js';
import { envVar } from './env-var.js';

const sampleEnv = defineServiceEnv('sample', {
  ...databaseEnv,
  ...kafkaEnv,
  ...grpcClientEnv('identity'),
  SAMPLE_LIMIT: envVar(z.coerce.number().int().positive().default(25), {
    description: 'How many items to return.',
  }),
});

const SECRET_URL = 'postgresql://sample:s3cr3t-value@postgres:5432/sample';

const validSource = {
  DATABASE_URL: SECRET_URL,
  KAFKA_BROKERS: 'kafka:9092',
  IDENTITY_GRPC_URL: 'identity:50051',
  OTEL_EXPORTER_OTLP_ENDPOINT: 'http://otel-lgtm:4318',
};

function problemsOf(source: Record<string, string | undefined>) {
  try {
    loadEnv(sampleEnv, source);
  } catch (error) {
    if (error instanceof EnvValidationError) return error;
    throw error;
  }
  throw new Error('expected EnvValidationError');
}

describe('defineServiceEnv / loadEnv', () => {
  it('parses a valid environment into typed values with defaults applied', () => {
    const env = loadEnv(sampleEnv, validSource);

    expect(env).toEqual({
      ...validSource,
      NODE_ENV: 'production',
      LOG_LEVEL: 'info',
      HTTP_PORT: 3000,
      SHUTDOWN_TIMEOUT_MS: 10_000,
      OTEL_SDK_DISABLED: false,
      GRPC_DEADLINE_MS: 2000,
      SAMPLE_LIMIT: 25,
    });
  });

  it('coerces numbers and booleans from strings', () => {
    const env = loadEnv(sampleEnv, {
      ...validSource,
      HTTP_PORT: '8080',
      OTEL_SDK_DISABLED: 'true',
      SAMPLE_LIMIT: '7',
    });

    expect([env.HTTP_PORT, env.OTEL_SDK_DISABLED, env.SAMPLE_LIMIT]).toEqual([8080, true, 7]);
  });

  it('rejects a missing secret', () => {
    const error = problemsOf({ ...validSource, DATABASE_URL: undefined });

    expect(error.problems).toEqual([{ variable: 'DATABASE_URL', message: 'required but not set' }]);
  });

  it('treats an empty value as not set', () => {
    const error = problemsOf({ ...validSource, DATABASE_URL: '' });

    expect(error.problems).toEqual([{ variable: 'DATABASE_URL', message: 'required but not set' }]);
  });

  it('lists every problem at once, with the service name', () => {
    const error = problemsOf({ ...validSource, KAFKA_BROKERS: undefined, HTTP_PORT: 'eighty' });

    expect(error.problems.map((p) => p.variable).sort()).toEqual(['HTTP_PORT', 'KAFKA_BROKERS']);
    expect(error.message).toContain('Invalid environment for sample');
  });

  it('never puts values in the error message', () => {
    const error = problemsOf({ ...validSource, DATABASE_URL: 'not a url but s3cr3t-value' });

    expect(error.problems[0]?.variable).toBe('DATABASE_URL');
    expect(error.message).not.toContain('s3cr3t-value');
  });

  it('ignores variables the service did not declare', () => {
    const env = loadEnv(sampleEnv, { ...validSource, GOOGLE_CLIENT_SECRET: 'other-service' });

    expect(env).not.toHaveProperty('GOOGLE_CLIENT_SECRET');
  });
});

describe('redactEnv', () => {
  it('replaces secrets and keeps everything else', () => {
    const redacted = redactEnv(sampleEnv, loadEnv(sampleEnv, validSource));

    expect(redacted.DATABASE_URL).toBe('[redacted]');
    expect(redacted.KAFKA_BROKERS).toBe('kafka:9092');
    expect(JSON.stringify(redacted)).not.toContain('s3cr3t-value');
  });
});

describe('envVar', () => {
  it('runs the cross-variable check after the schema and reports its problems', () => {
    const checked = defineServiceEnv(
      'checked',
      {
        MODE: envVar(z.enum(['real', 'fake']).default('real'), { description: 'Which adapter.' }),
      },
      {
        check: (v) =>
          v.NODE_ENV === 'production' && v.MODE === 'fake'
            ? [{ variable: 'MODE', message: 'fake is not allowed in production' }]
            : [],
      },
    );
    const base = { OTEL_EXPORTER_OTLP_ENDPOINT: 'http://collector:4318' };

    expect(loadEnv(checked, { ...base, NODE_ENV: 'test', MODE: 'fake' }).MODE).toBe('fake');
    expect(() => loadEnv(checked, { ...base, MODE: 'fake' })).toThrow(
      expect.objectContaining({
        name: 'EnvValidationError',
        problems: [{ variable: 'MODE', message: 'fake is not allowed in production' }],
      }) as Error,
    );
  });

  it('allows an optional secret, needed only in some setups', () => {
    expect(() =>
      envVar(z.string().min(1).optional(), { description: 'An OAuth secret.', secret: true }),
    ).not.toThrow();
  });

  it('refuses a secret with a default', () => {
    expect(() =>
      envVar(z.string().default('dev-secret'), { description: 'A token.', secret: true }),
    ).toThrow(/secret must not have a default/);
  });

  it('refuses a variable declared without metadata', () => {
    expect(() => defineServiceEnv('broken', { PLAIN: z.string() })).toThrow(/without envVar/);
  });

  it('refuses names that are not UPPER_SNAKE_CASE', () => {
    const lower = envVar(z.string(), { description: 'Lower-case name.' });

    expect(() => defineServiceEnv('broken', { lowerCase: lower })).toThrow(
      /Invalid env variable name/,
    );
  });
});

describe('describeServiceEnv', () => {
  it('reports required, default, secret and description for each variable', () => {
    const vars = Object.fromEntries(describeServiceEnv(sampleEnv).map((v) => [v.name, v]));

    expect(vars.DATABASE_URL).toMatchObject({ required: true, secret: true });
    expect(vars.DATABASE_URL).not.toHaveProperty('default');
    expect(vars.HTTP_PORT).toMatchObject({ required: false, default: '3000' });
    expect(vars.OTEL_SDK_DISABLED).toMatchObject({ required: false, default: 'false' });
    expect(vars.IDENTITY_GRPC_URL?.description).toMatch(/identity gRPC server/);
  });
});
