import { existsSync } from 'node:fs';
import { readdir, readFile, writeFile } from 'node:fs/promises';
import { join, relative } from 'node:path';
import { pathToFileURL } from 'node:url';
import { tsImport } from 'tsx/esm/api';
import { isServiceEnv, type ServiceEnv } from '../define-service-env.js';
import {
  checkComposeMatchesSchemas,
  collectEnvReferences,
  type ComposeFile,
} from '../generate/compose.js';
import { renderEnvDocs } from '../generate/render-env-docs.js';
import { envExamplePath, renderEnvExample } from '../generate/render-env-example.js';

export const ENV_DOCS = 'docs/env.md';
export const COMPOSE_DIR = 'infra/compose';

export interface EnvCliOptions {
  command: 'generate' | 'check';
  /** Repo root: where apps/, infra/compose/ and docs/ are. */
  root: string;
  /** Writes a generated file. Defaults to the filesystem; tests capture it instead. */
  write?: (path: string, content: string) => Promise<void>;
  report?: (line: string) => void;
}

export interface EnvCliResult {
  problems: string[];
  written: string[];
}

/** `pnpm env:generate` / `pnpm env:check` (ADR-014). */
export async function runEnvCli(options: EnvCliOptions): Promise<EnvCliResult> {
  const { command, root } = options;
  const write = options.write ?? ((path, content) => writeFile(path, content));
  const report = options.report ?? (() => undefined);

  const services = await loadServiceEnvs(root);
  const composeFiles = await loadComposeFiles(root);
  const problems: string[] = [];
  const written: string[] = [];

  const outputs = new Map<string, string>([[ENV_DOCS, renderEnvDocs(services)]]);
  if (composeFiles.length > 0) {
    problems.push(...checkComposeMatchesSchemas(composeFiles, services));
    for (const file of composeFiles) {
      const references = collectEnvReferences([file], services);
      problems.push(...references.problems);
      outputs.set(envExamplePath(file.path), renderEnvExample(references.references, file.path));
    }
  }

  report(`services with an env schema: ${services.map((s) => s.service).join(', ') || 'none yet'}`);
  if (composeFiles.length === 0) {
    report(`no compose files in ${COMPOSE_DIR} yet: env examples and compose checks skipped`);
  }

  for (const [path, content] of outputs) {
    const file = join(root, path);
    const current = existsSync(file) ? await readFile(file, 'utf8') : undefined;
    if (current === content) continue;
    if (command === 'generate') {
      await write(file, content);
      written.push(path);
    } else {
      problems.push(`${path} is out of date: run pnpm env:generate`);
    }
  }
  return { problems, written };
}

/** Each `apps/<app>/src/config/env.ts` must export exactly one `defineServiceEnv(...)`. */
async function loadServiceEnvs(root: string): Promise<ServiceEnv[]> {
  const appsDir = join(root, 'apps');
  const apps = existsSync(appsDir) ? await readdir(appsDir) : [];
  const envs: ServiceEnv[] = [];
  for (const app of apps.sort()) {
    const file = join(appsDir, app, 'src/config/env.ts');
    if (!existsSync(file)) continue;
    const mod = (await tsImport(pathToFileURL(file).href, import.meta.url)) as Record<
      string,
      unknown
    >;
    const found = Object.values(mod).filter(isServiceEnv);
    if (found.length !== 1 || !found[0]) {
      throw new Error(
        `${relative(root, file)} must export exactly one defineServiceEnv(...), found ${found.length}`,
      );
    }
    envs.push(found[0]);
  }
  return envs;
}

async function loadComposeFiles(root: string): Promise<ComposeFile[]> {
  const dir = join(root, COMPOSE_DIR);
  if (!existsSync(dir)) return [];
  const names = (await readdir(dir)).filter((n) => /^compose.*\.ya?ml$/.test(n)).sort();
  return Promise.all(
    names.map(async (name) => ({
      path: `${COMPOSE_DIR}/${name}`,
      content: await readFile(join(dir, name), 'utf8'),
    })),
  );
}
