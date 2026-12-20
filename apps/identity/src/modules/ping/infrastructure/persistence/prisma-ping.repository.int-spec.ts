import { Test, type TestingModule } from '@nestjs/testing';
import { afterAll, beforeAll } from 'vitest';
import { startTestDatabase, type TestDatabase } from '../../../../../test/support/postgres.js';
import { DatabaseModule } from '../../../../infrastructure/database/database.module.js';
import { pingRepositoryContract } from '../../application/ports/__contracts__/ping-repository.contract.js';
import { PrismaPingRepository } from './prisma-ping.repository.js';

let db: TestDatabase;
let moduleRef: TestingModule;

beforeAll(async () => {
  db = await startTestDatabase();
  moduleRef = await Test.createTestingModule({
    imports: [DatabaseModule.forRoot({ url: db.url })],
    providers: [PrismaPingRepository],
  }).compile();
  await moduleRef.init();
});

afterAll(async () => {
  await moduleRef.close();
  await db.stop();
});

pingRepositoryContract(() => moduleRef.get(PrismaPingRepository));
