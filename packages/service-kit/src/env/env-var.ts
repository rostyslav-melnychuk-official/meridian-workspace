import { z } from 'zod';

/** Metadata every environment variable carries. Read by the loader, redaction and the generators. */
export interface EnvVarMeta {
  /** What the variable is for, in one sentence. Shown in docs/env.md and .env.example. */
  description: string;
  /** Secrets have no default (they may be optional), are redacted wherever config is shown, and are left empty in .env.example. */
  secret?: boolean;
  /** A realistic value for .env.example and the docs. Never a real secret. */
  example?: string;
}

/** A Zod schema for one variable. It receives a string or `undefined`, as `process.env` holds. */
export type EnvSchema = z.ZodType;

export type EnvShape = Record<string, EnvSchema>;

const envVarMeta = new WeakMap<EnvSchema, EnvVarMeta>();

/**
 * Declares one variable: its schema plus metadata. Chain `.default()` / `.optional()` on the schema
 * before passing it in, so the metadata stays attached to the schema the service actually uses.
 */
export function envVar<S extends EnvSchema>(schema: S, meta: EnvVarMeta): S {
  // A secret may be optional (needed only in some setups, e.g. a real OAuth client), but never
  // defaulted: a default would be a secret committed to the repository.
  if (meta.secret && defaultOf(schema) !== undefined) {
    throw new Error(`A secret must not have a default: ${meta.description}`);
  }
  envVarMeta.set(schema, meta);
  return schema;
}

export function metaOf(schema: EnvSchema): EnvVarMeta {
  const meta = envVarMeta.get(schema);
  if (!meta) {
    throw new Error(
      'Environment variable declared without envVar(): description and secret flag are required',
    );
  }
  return meta;
}

/** Facts about one variable that docs and checks need, derived from its schema. */
export interface EnvVarInfo extends EnvVarMeta {
  name: string;
  required: boolean;
  default?: string;
}

export function describeEnvVar(name: string, schema: EnvSchema): EnvVarInfo {
  const meta = metaOf(schema);
  const required = !schema.safeParse(undefined).success;
  const info: EnvVarInfo = { name, required, ...meta };
  const defaultValue = defaultOf(schema);
  if (defaultValue !== undefined) info.default = defaultValue;
  return info;
}

function defaultOf(schema: EnvSchema): string | undefined {
  const def = (schema as unknown as { _zod: { def: { type: string; defaultValue?: unknown } } })
    ._zod.def;
  if (def.type !== 'default') return undefined;
  const value = def.defaultValue;
  return typeof value === 'string' || typeof value === 'number' || typeof value === 'boolean'
    ? String(value)
    : JSON.stringify(value);
}
