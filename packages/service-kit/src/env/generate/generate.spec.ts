import { describe, expect, it } from 'vitest';
import { z } from 'zod';
import { databaseEnv, grpcClientEnv, kafkaEnv } from '../catalogue.js';
import { defineServiceEnv } from '../define-service-env.js';
import { envVar } from '../env-var.js';
import { checkComposeMatchesSchemas, collectEnvReferences } from './compose.js';
import { renderEnvDocs } from './render-env-docs.js';
import { envExamplePath, renderEnvExample } from './render-env-example.js';

const identityEnv = defineServiceEnv('identity', {
  ...databaseEnv,
  GOOGLE_CLIENT_SECRET: envVar(z.string().min(1), {
    description: 'Google OAuth client secret.',
    secret: true,
  }),
});
const characterEnv = defineServiceEnv('character', {
  ...databaseEnv,
  ...kafkaEnv,
  ...grpcClientEnv('identity'),
});

const compose = (content: string) => [{ path: 'infra/compose/compose.yml', content }];

const validCompose = compose(`
x-meridian-env:
  POSTGRES_PASSWORD:
    description: Password of the postgres superuser.
    secret: true
services:
  postgres:
    environment:
      POSTGRES_PASSWORD: \${POSTGRES_PASSWORD}
  identity:
    environment:
      DATABASE_URL: \${IDENTITY_DATABASE_URL}
      GOOGLE_CLIENT_SECRET: \${GOOGLE_CLIENT_SECRET}
      OTEL_EXPORTER_OTLP_ENDPOINT: \${OTEL_EXPORTER_OTLP_ENDPOINT:-http://otel-collector:4318}
      LOG_LEVEL: \${LOG_LEVEL:-info}
  identity-migrate:
    environment:
      - DATABASE_URL=\${IDENTITY_DATABASE_URL}
  character:
    environment:
      DATABASE_URL: \${CHARACTER_DATABASE_URL}
      KAFKA_BROKERS: kafka:9092
      IDENTITY_GRPC_URL: identity:50051
      OTEL_EXPORTER_OTLP_ENDPOINT: \${OTEL_EXPORTER_OTLP_ENDPOINT:-http://otel-collector:4318}
      LOG_LEVEL: \${LOG_LEVEL:-info}
`);

describe('checkComposeMatchesSchemas', () => {
  it('accepts services that set every required variable and nothing undeclared', () => {
    expect(checkComposeMatchesSchemas(validCompose, [identityEnv, characterEnv])).toEqual([]);
  });

  it('reports a missing required variable and an undeclared one', () => {
    const problems = checkComposeMatchesSchemas(
      compose(`
services:
  identity:
    environment:
      DATABASE_URL: \${IDENTITY_DATABASE_URL}
      OTEL_EXPORTER_OTLP_ENDPOINT: http://otel-collector:4318
      SESSION_SECRET: \${SESSION_SECRET}
`),
      [identityEnv],
    );

    expect(problems).toEqual([
      'infra/compose/compose.yml: identity does not set required GOOGLE_CLIENT_SECRET',
      'infra/compose/compose.yml: identity sets SESSION_SECRET, which its env schema does not declare',
    ]);
  });

  it('refuses env_file, which would hide variables from the check', () => {
    const problems = checkComposeMatchesSchemas(
      compose(`
services:
  character:
    env_file: .env
    environment:
      DATABASE_URL: x
      KAFKA_BROKERS: kafka:9092
      IDENTITY_GRPC_URL: identity:50051
      OTEL_EXPORTER_OTLP_ENDPOINT: http://otel-collector:4318
`),
      [characterEnv],
    );

    expect(problems).toEqual([
      'infra/compose/compose.yml: character uses env_file; list its variables under environment: instead',
    ]);
  });
});

describe('collectEnvReferences', () => {
  it('describes each ${VAR} by the schema variable or x-meridian-env entry it feeds', () => {
    const { references, problems } = collectEnvReferences(validCompose, [
      identityEnv,
      characterEnv,
    ]);

    expect(problems).toEqual([]);
    expect(references.map((r) => [r.name, r.secret, r.usedBy])).toEqual([
      ['CHARACTER_DATABASE_URL', true, ['character: DATABASE_URL']],
      ['GOOGLE_CLIENT_SECRET', true, ['identity: GOOGLE_CLIENT_SECRET']],
      ['IDENTITY_DATABASE_URL', true, ['identity: DATABASE_URL', 'identity-migrate: DATABASE_URL']],
      ['LOG_LEVEL', false, ['identity: LOG_LEVEL', 'character: LOG_LEVEL']],
      [
        'OTEL_EXPORTER_OTLP_ENDPOINT',
        false,
        ['identity: OTEL_EXPORTER_OTLP_ENDPOINT', 'character: OTEL_EXPORTER_OTLP_ENDPOINT'],
      ],
      ['POSTGRES_PASSWORD', true, ['postgres: POSTGRES_PASSWORD']],
    ]);
  });

  it('reports a reference nothing describes', () => {
    const { problems } = collectEnvReferences(
      compose(`
services:
  edge:
    environment:
      TUNNEL_TOKEN: \${CLOUDFLARE_TUNNEL_TOKEN}
`),
      [],
    );

    expect(problems).toEqual([
      'infra/compose/compose.yml: edge.TUNNEL_TOKEN uses ${CLOUDFLARE_TUNNEL_TOKEN}, which no service schema or x-meridian-env describes',
    ]);
  });
});

describe('renderEnvExample', () => {
  it('leaves secrets empty and fills examples or defaults for the rest', () => {
    const { references } = collectEnvReferences(validCompose, [identityEnv, characterEnv]);

    const example = renderEnvExample(references, 'infra/compose/compose.yml');

    expect(example).toContain('IDENTITY_DATABASE_URL=\n');
    expect(example).toContain('POSTGRES_PASSWORD=\n');
    expect(example).toContain('OTEL_EXPORTER_OTLP_ENDPOINT=http://otel-collector:4318\n');
    expect(example).toContain('LOG_LEVEL=debug\n');
    expect(example).toContain(
      '# Used by identity: DATABASE_URL, identity-migrate: DATABASE_URL. Secret.',
    );
    expect(example).not.toContain('change-me');
    expect(example).toContain('from infra/compose/compose.yml and the service env schemas');
  });
});

describe('envExamplePath', () => {
  it('names one example per compose file: .env for development, meridian.env for the NAS', () => {
    expect(envExamplePath('infra/compose/compose.dev.yml')).toBe('infra/compose/.env.example');
    expect(envExamplePath('infra/compose/compose.yml')).toBe('infra/compose/meridian.env.example');
    expect(envExamplePath('infra/compose/compose.observability.yml')).toBe(
      'infra/compose/compose.observability.env.example',
    );
  });
});

describe('renderEnvDocs', () => {
  it('lists the catalogue with its users and one table per service', () => {
    const docs = renderEnvDocs([identityEnv, characterEnv]);

    expect(docs).toContain('| `DATABASE_URL` | yes |  | yes | character, identity |');
    expect(docs).toContain('| `KAFKA_BROKERS` | yes |  |  | character |');
    expect(docs.indexOf('## character')).toBeLessThan(docs.indexOf('## identity'));
    expect(docs).toContain(
      '| `GOOGLE_CLIENT_SECRET` | yes |  | yes | Google OAuth client secret. |',
    );
    expect(docs).toContain('| `HTTP_PORT` | no | `3000` |  |');
  });

  it('says so when no service declares its environment yet', () => {
    expect(renderEnvDocs([])).toContain('No service declares its environment yet.');
  });
});
