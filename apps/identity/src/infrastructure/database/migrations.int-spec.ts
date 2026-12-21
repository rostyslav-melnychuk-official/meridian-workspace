import { readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { PrismaPg } from '@prisma/adapter-pg';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { startTestDatabase, type TestDatabase } from '../../../test/support/postgres.js';
import { PrismaClient } from '../../generated/prisma/client.js';

/** Data migrations: each one's SQL run against rows like those it was written for. */
const migration = (name: string) =>
  fileURLToPath(new URL(`../../../prisma/migrations/${name}/migration.sql`, import.meta.url));

let db: TestDatabase;
let prisma: PrismaClient;

beforeAll(async () => {
  db = await startTestDatabase();
  prisma = new PrismaClient({ adapter: new PrismaPg({ connectionString: db.url }) });
});

afterAll(async () => {
  await prisma.$disconnect();
  await db.stop();
});

describe('remove_character_sheet_permissions', () => {
  it('access-control › Retired sheet permissions are removed', async () => {
    const user = '00000000-0000-7000-8000-000000000001';
    const admin = '00000000-0000-7000-8000-000000000002';
    await prisma.$executeRaw`
      INSERT INTO "user" (id, google_subject, email, display_name, last_signed_in_at, updated_at)
      VALUES (${user}::uuid, 'google-1', 'u1@example.com', 'U1', now(), now()),
             (${admin}::uuid, 'google-2', 'u2@example.com', 'U2', now(), now())`;
    const grants: [string, string][] = [
      [user, 'character.sheet.create'],
      [user, 'character.sheet.assign'],
      [user, 'character.sheet.update'],
      [user, 'character.sheet.delete'],
      [user, 'game.campaign.create'],
      [admin, 'character.sheet.create'],
      [admin, 'identity.permission.manage'],
    ];
    for (const [userId, permission] of grants) {
      await prisma.$executeRaw`
        INSERT INTO "user_permission" (user_id, permission, granted_at, updated_at)
        VALUES (${userId}::uuid, ${permission}, now(), now())`;
    }

    await prisma.$executeRawUnsafe(
      await readFile(migration('20261221180000_remove_character_sheet_permissions'), 'utf8'),
    );

    const left = await prisma.userPermission.findMany({
      select: { userId: true, permission: true },
      orderBy: [{ userId: 'asc' }, { permission: 'asc' }],
    });
    expect(left).toEqual([
      { userId: user, permission: 'game.campaign.create' },
      { userId: admin, permission: 'identity.permission.manage' },
    ]);
  });
});
