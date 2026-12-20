#!/usr/bin/env node
// `pnpm env:generate` / `pnpm env:check` from the repo root (ADR-014).
import { relative } from 'node:path';
import { runEnvCli } from './run-env-cli.js';

const command = process.argv[2];
if (command !== 'generate' && command !== 'check') {
  process.stderr.write('usage: meridian-env generate|check\n');
  process.exit(2);
}

const root = process.cwd();
const report = (line: string) => process.stdout.write(`${line}\n`);
const { problems, written } = await runEnvCli({ command, root, report });

for (const path of written) report(`wrote ${relative(root, path) || path}`);
for (const problem of problems) process.stderr.write(`✗ ${problem}\n`);
if (problems.length === 0) {
  report(command === 'check' ? 'env check passed' : 'env files up to date');
}
process.exitCode = problems.length === 0 ? 0 : 1;
