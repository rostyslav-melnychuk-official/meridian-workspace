import { Test, type TestingModule } from '@nestjs/testing';
import { afterAll, beforeAll, beforeEach } from 'vitest';
import { startTestDatabase, type TestDatabase } from '../../../../../test/support/postgres.js';
import { DatabaseModule } from '../../../../infrastructure/database/database.module.js';
import { PrismaService } from '../../../../infrastructure/database/prisma.service.js';
import { identityStoreContract } from '../../application/ports/__contracts__/identity-store.contract.js';
import {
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
    providers: [PrismaUserRepository, PrismaSessionRepository, PrismaSignInStore],
  }).compile();
  await moduleRef.init();
});

beforeEach(async () => {
  await moduleRef.get(PrismaService)
    .$executeRaw`TRUNCATE "session", "user", "sign_in_attempt" CASCADE`;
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
  }),
);
