import { parse } from 'yaml';
import { z } from 'zod';
import { describeServiceEnv, type ServiceEnv } from '../define-service-env.js';
import type { EnvVarInfo, EnvVarMeta } from '../env-var.js';

/** A docker compose file, reduced to what the env checks need. */
const composeFileSchema = z
  .object({
    services: z
      .record(
        z.string(),
        z
          .object({
            environment: z
              .union([
                z.record(z.string(), z.union([z.string(), z.number(), z.boolean(), z.null()])),
                z.array(z.string()),
              ])
              .optional(),
            env_file: z.unknown().optional(),
          })
          .loose(),
      )
      .default({}),
    /** Descriptions for `${VAR}` references that no service schema covers (e.g. POSTGRES_PASSWORD). */
    'x-meridian-env': z
      .record(
        z.string(),
        z.object({
          description: z.string(),
          secret: z.boolean().optional(),
          example: z.string().optional(),
        }),
      )
      .default({}),
  })
  .loose();

export interface ComposeFile {
  path: string;
  content: string;
}

interface ComposeService {
  file: string;
  name: string;
  environment: Record<string, string>;
  hasEnvFile: boolean;
}

/** A `${VAR}` the operator sets in .env, and what it means. */
export interface EnvReference extends EnvVarMeta {
  name: string;
  /** Where it is used, e.g. `identity: DATABASE_URL`. */
  usedBy: string[];
}

const REFERENCE = /\$\{([A-Z_][A-Z0-9_]*)(?:(?::?[-?+])[^}]*)?\}/g;

function readCompose(files: readonly ComposeFile[]) {
  const services: ComposeService[] = [];
  const extraMeta: Record<string, EnvVarMeta> = {};
  for (const file of files) {
    const parsed = composeFileSchema.parse(parse(file.content) ?? {});
    Object.assign(extraMeta, parsed['x-meridian-env']);
    for (const [name, service] of Object.entries(parsed.services)) {
      services.push({
        file: file.path,
        name,
        environment: normalizeEnvironment(service.environment),
        hasEnvFile: service.env_file !== undefined,
      });
    }
  }
  return { services, extraMeta };
}

function normalizeEnvironment(environment: unknown): Record<string, string> {
  if (Array.isArray(environment)) {
    return Object.fromEntries(
      environment.map((entry: string) => {
        const [key = '', ...rest] = entry.split('=');
        return [key, rest.join('=')];
      }),
    );
  }
  if (environment && typeof environment === 'object') {
    return Object.fromEntries(
      Object.entries(environment).map(([k, v]) => [k, v == null ? '' : String(v)]),
    );
  }
  return {};
}

/** Every `${VAR}` in the compose services' environment, with the metadata of what it feeds. */
export function collectEnvReferences(
  files: readonly ComposeFile[],
  services: readonly ServiceEnv[],
): { references: EnvReference[]; problems: string[] } {
  const { services: composeServices, extraMeta } = readCompose(files);
  const byName = new Map(services.map((s) => [s.service, s]));
  const references = new Map<string, EnvReference>();
  const problems: string[] = [];

  for (const svc of composeServices) {
    const schema = byName.get(baseServiceName(svc.name, byName));
    const vars = schema
      ? Object.fromEntries(describeServiceEnv(schema).map((v) => [v.name, v]))
      : {};
    for (const [key, value] of Object.entries(svc.environment)) {
      for (const match of value.matchAll(REFERENCE)) {
        const ref = match[1] ?? '';
        const meta: EnvVarMeta | EnvVarInfo | undefined = extraMeta[ref] ?? vars[key];
        if (!meta) {
          problems.push(
            `${svc.file}: ${svc.name}.${key} uses \${${ref}}, which no service schema or x-meridian-env describes`,
          );
          continue;
        }
        const existing = references.get(ref);
        const usage = `${svc.name}: ${key}`;
        if (existing) existing.usedBy.push(usage);
        else {
          const example = meta.example ?? (meta as Partial<EnvVarInfo>).default;
          references.set(ref, {
            name: ref,
            description: meta.description,
            secret: meta.secret ?? false,
            ...(example === undefined ? {} : { example }),
            usedBy: [usage],
          });
        }
      }
    }
  }
  return {
    references: [...references.values()].sort((a, b) => a.name.localeCompare(b.name)),
    problems,
  };
}

/** `identity-migrate` runs identity's image, so its references take identity's metadata. */
function baseServiceName(name: string, known: Map<string, ServiceEnv>): string {
  if (known.has(name)) return name;
  const prefix = [...known.keys()].find((service) => name.startsWith(`${service}-`));
  return prefix ?? name;
}

/**
 * Each compose service named after a service schema must set every required variable, may set
 * optional ones, and must not set anything the schema doesn't declare (ADR-014).
 */
export function checkComposeMatchesSchemas(
  files: readonly ComposeFile[],
  services: readonly ServiceEnv[],
): string[] {
  const { services: composeServices } = readCompose(files);
  const problems: string[] = [];
  for (const schema of services) {
    for (const svc of composeServices.filter((s) => s.name === schema.service)) {
      const declared = describeServiceEnv(schema);
      const set = new Set(Object.keys(svc.environment));
      if (svc.hasEnvFile) {
        problems.push(
          `${svc.file}: ${svc.name} uses env_file; list its variables under environment: instead`,
        );
      }
      for (const v of declared.filter((d) => d.required && !set.has(d.name))) {
        problems.push(`${svc.file}: ${svc.name} does not set required ${v.name}`);
      }
      const known = new Set(declared.map((d) => d.name));
      for (const key of [...set].filter((k) => !known.has(k)).sort()) {
        problems.push(
          `${svc.file}: ${svc.name} sets ${key}, which its env schema does not declare`,
        );
      }
    }
  }
  return problems;
}
