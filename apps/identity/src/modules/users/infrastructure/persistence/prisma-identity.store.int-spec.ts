import { Test, type TestingModule } from '@nestjs/testing';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { startTestDatabase, type TestDatabase } from '../../../../../test/support/postgres.js';
import { DatabaseModule } from '../../../../infrastructure/database/database.module.js';
import { PrismaService } from '../../../../infrastructure/database/prisma.service.js';
import { identityStoreContract } from '../../application/ports/__contracts__/identity-store.contract.js';
import { Session } from '../../domain/session.js';
import { User } from '../../domain/user.js';
import {
  PrismaPermissionGrantRepository,
  PrismaSessionRepository,
  PrismaSignInStore,
  PrismaUserRepository,
} from './prisma-identity.store.js';

let db: TestDatabase;
let moduleRef: TestingModule;

beforeAll(async () => {
  db = await startTestDatabase();
  moduleRef = await Test.createTestingModule({
    imports: [DatabaseModule.forRoot({ url: db.url })],
    providers: [
      PrismaUserRepository,
      PrismaSessionRepository,
      PrismaSignInStore,
      PrismaPermissionGrantRepository,
    ],
  }).compile();
  await moduleRef.init();
});

beforeEach(async () => {
  await moduleRef.get(PrismaService)
    .$executeRaw`TRUNCATE "user_permission", "session", "user", "sign_in_attempt" CASCADE`;
});

afterAll(async () => {
  await moduleRef.close();
  await db.stop();
});

identityStoreContract(() =>
  Promise.resolve({
    users: moduleRef.get(PrismaUserRepository),
    sessions: moduleRef.get(PrismaSessionRepository),
    signIns: moduleRef.get(PrismaSignInStore),
    grants: moduleRef.get(PrismaPermissionGrantRepository),
  }),
);

describe('user_permission in Postgres', () => {
  const id = (n: number) => `00000000-0000-7000-8000-${n.toString().padStart(12, '0')}`;
  const now = new Date('2026-12-21T10:00:00.000Z');
  const profileOf = (n: number) => ({
    subject: `google-${n.toString()}`,
    email: `u${n.toString()}@example.com`,
    emailVerified: true,
    displayName: `U${n.toString()}`,
    avatarUrl: null,
  });

  async function signIn(n: number, hash = `hash-${n.toString()}`) {
    await moduleRef
      .get(PrismaSignInStore)
      .completeSignIn(
        User.register(id(n), profileOf(n), now),
        Session.start(id(n + 100), id(n), hash, now),
        now,
      );
  }

  it("drops a user's grants with the user, and keeps grants they gave with no granter", async () => {
    await signIn(1);
    await signIn(2);
    const grants = moduleRef.get(PrismaPermissionGrantRepository);
    await grants.add([
      { userId: id(1), permission: 'character.sheet.create', grantedBy: id(2), grantedAt: now },
      { userId: id(2), permission: 'character.sheet.create', grantedBy: null, grantedAt: now },
    ]);

    await moduleRef.get(PrismaService).user.delete({ where: { id: id(2) } });

    await expect(grants.listForUser(id(2))).resolves.toEqual([]);
    expect(await grants.listForUser(id(1))).toEqual([
      { userId: id(1), permission: 'character.sheet.create', grantedBy: null, grantedAt: now },
    ]);
  });

  it('rolls the sign-in grants back when the session insert fails', async () => {
    await signIn(1, 'taken');

    await expect(
      moduleRef
        .get(PrismaSignInStore)
        .completeSignIn(
          User.register(id(2), profileOf(2), now),
          Session.start(id(102), id(2), 'taken', now),
          now,
          [
            {
              userId: id(2),
              permission: 'identity.permission.manage',
              grantedBy: null,
              grantedAt: now,
            },
          ],
        ),
    ).rejects.toThrow();

    await expect(
      moduleRef.get(PrismaPermissionGrantRepository).listForUser(id(2)),
    ).resolves.toEqual([]);
    await expect(moduleRef.get(PrismaUserRepository).findById(id(2))).resolves.toBeNull();
  });

  it('drops stored names that are no longer in the catalogue', async () => {
    await signIn(1);
    await moduleRef.get(PrismaService).$executeRaw`
      INSERT INTO "user_permission" ("user_id", "permission", "granted_at", "updated_at")
      VALUES (${id(1)}::uuid, 'retired.old.thing', now(), now())`;

    await expect(
      moduleRef.get(PrismaPermissionGrantRepository).listForUser(id(1)),
    ).resolves.toEqual([]);
  });
});
