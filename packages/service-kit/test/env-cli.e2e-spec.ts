import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { ENV_DOCS, runEnvCli } from '../src/env/cli/run-env-cli.js';

const root = join(import.meta.dirname, 'fixtures/env-repo');
// The fixture's compose.yml is a production file, so its example is meridian.env.example.
const ENV_EXAMPLE = 'infra/compose/meridian.env.example';

async function generate() {
  const files = new Map<string, string>();
  const result = await runEnvCli({
    command: 'generate',
    root,
    write: (path, content) => {
      files.set(path.slice(root.length + 1), content);
      return Promise.resolve();
    },
  });
  return { ...result, files };
}

describe('env CLI', () => {
  it("generates docs and the compose file's env example from service env.ts files loaded as separate modules", async () => {
    const { problems, files } = await generate();

    expect(problems).toEqual([]);
    expect(files.get(ENV_DOCS)).toContain(
      '| `SAMPLE_TOKEN` | yes |  | yes | Token for the sample API. |',
    );
    expect(files.get(ENV_DOCS)).toContain('| `DATABASE_URL` | yes |  | yes | sample |');
    expect(files.get(ENV_EXAMPLE)).toContain('SAMPLE_DATABASE_URL=\n');
    expect(files.get(ENV_EXAMPLE)).toContain(
      '# Token for the sample API.\n# Used by sample: SAMPLE_TOKEN. Secret.\nSAMPLE_TOKEN=\n',
    );
  });

  it('check fails while the generated files are missing or stale', async () => {
    const { problems } = await runEnvCli({ command: 'check', root });

    expect(problems).toEqual([
      'docs/env.md is out of date: run pnpm env:generate',
      'infra/compose/meridian.env.example is out of date: run pnpm env:generate',
    ]);
  });

  it('leaves the fixture untouched (generate wrote through the callback)', async () => {
    await generate();

    await expect(readFile(join(root, ENV_DOCS), 'utf8')).rejects.toThrow(/ENOENT/);
  });
});
