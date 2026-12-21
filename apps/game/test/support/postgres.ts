import { execFile } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { promisify } from 'node:util';
import { PostgreSqlContainer, type StartedPostgreSqlContainer } from '@testcontainers/postgresql';

const appRoot = fileURLToPath(new URL('../..', import.meta.url));
const run = promisify(execFile);

export interface TestDatabase {
  url: string;
  stop(): Promise<void>;
}

/**
 * A fresh Postgres 18 in Docker with game's real migrations applied by the Prisma CLI, as the
 * `game-migrate` job does (backend-testing). One per test file.
 */
export async function startTestDatabase(): Promise<TestDatabase> {
  const container: StartedPostgreSqlContainer = await new PostgreSqlContainer('postgres:18')
    .withDatabase('game')
    .withUsername('game')
    .withPassword('game')
    .start();
  const url = container.getConnectionUri();
  await run('pnpm', ['exec', 'prisma', 'migrate', 'deploy'], {
    cwd: appRoot,
    // eslint-disable-next-line no-restricted-properties -- the CLI needs PATH and HOME, plus the URL
    env: { ...process.env, DATABASE_URL: url },
  });
  return {
    url,
    stop: async () => {
      await container.stop();
    },
  };
}
