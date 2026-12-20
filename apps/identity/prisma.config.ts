// Prisma CLI config (generate, migrate). Not part of the service: the running service gets its
// database URL from its typed env (src/config/env.ts) and passes it to the driver adapter.
import { defineConfig } from 'prisma/config';

export default defineConfig({
  schema: 'prisma/schema.prisma',
  migrations: { path: 'prisma/migrations' },
  // Read lazily rather than with Prisma's env(), which throws when unset: `prisma generate` runs
  // in builds that have no database. Migrate commands fail with a clear message without it.
  // eslint-disable-next-line no-restricted-properties -- CLI tooling config, not service code
  datasource: { url: process.env.DATABASE_URL },
});
