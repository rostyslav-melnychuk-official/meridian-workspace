import { Test, type TestingModule } from '@nestjs/testing';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { startTestDatabase, type TestDatabase } from '../../../../../test/support/postgres.js';
import { DatabaseModule } from '../../../../infrastructure/database/database.module.js';
import { PrismaService } from '../../../../infrastructure/database/prisma.service.js';
import {
  CONTRACT_CAMPAIGNS,
  contractId,
  sheetRepositoryContract,
} from '../../application/ports/__contracts__/sheet-repository.contract.js';
import { ActiveSheetExistsError } from '../../domain/errors.js';
import { SheetContent } from '../../domain/sheet-content.js';
import { Sheet } from '../../domain/sheet.js';
import { PrismaSheetRepository } from './prisma-sheet.repository.js';

let db: TestDatabase;
let moduleRef: TestingModule;

beforeAll(async () => {
  db = await startTestDatabase();
  moduleRef = await Test.createTestingModule({
    imports: [DatabaseModule.forRoot({ url: db.url })],
    providers: [PrismaSheetRepository],
  }).compile();
  await moduleRef.init();
});

beforeEach(async () => {
  const prisma = moduleRef.get(PrismaService);
  await prisma.$executeRaw`TRUNCATE "sheet", "campaign_member", "campaign" CASCADE`;
  // The sheet's campaign is a foreign key inside game's database.
  for (const [i, id] of CONTRACT_CAMPAIGNS.entries()) {
    await prisma.campaign.create({
      data: { id, name: `C${i.toString()}`, inviteCode: `code-${i.toString()}`, createdBy: id },
    });
  }
});

afterAll(async () => {
  await moduleRef.close();
  await db.stop();
});

sheetRepositoryContract(() => Promise.resolve(moduleRef.get(PrismaSheetRepository)));

describe('PrismaSheetRepository against Postgres', () => {
  const now = new Date('2026-12-21T10:00:00.000Z');
  const sheetFor = (n: number, assignee: string | null) =>
    Sheet.create({
      id: contractId(300 + n),
      campaignId: CONTRACT_CAMPAIGNS[0] ?? '',
      assigneeId: assignee,
      content: SheetContent.blank(`Hero ${n.toString()}`),
      createdBy: contractId(900),
      now,
    });

  it('keeps one active sheet when two creates for one player run at once', async () => {
    const repo = moduleRef.get(PrismaSheetRepository);
    const player = contractId(500);

    const results = await Promise.allSettled([
      repo.create(sheetFor(1, player)),
      repo.create(sheetFor(2, player)),
    ]);

    expect(results.filter((r) => r.status === 'fulfilled')).toHaveLength(1);
    const rejected = results.find((r) => r.status === 'rejected');
    expect(rejected?.reason).toBeInstanceOf(ActiveSheetExistsError);
    await expect(repo.hasActiveSheet(CONTRACT_CAMPAIGNS[0] ?? '', player)).resolves.toBe(true);
  });

  it('lets only one of two saves from the same version win', async () => {
    const repo = moduleRef.get(PrismaSheetRepository);
    const sheet = sheetFor(1, null);
    await repo.create(sheet);

    const results = await Promise.allSettled([
      repo.save(sheet.withPowerReserve(1, now), 1),
      repo.save(sheet.withPowerReserve(2, now), 1),
    ]);

    expect(results.map((r) => r.status).sort()).toEqual(['fulfilled', 'rejected']);
    expect((await repo.findById(sheet.id))?.version).toBe(2);
  });

  it('deletes the sheets of a deleted campaign', async () => {
    const repo = moduleRef.get(PrismaSheetRepository);
    await repo.create(sheetFor(1, null));
    await moduleRef
      .get(PrismaService)
      .campaign.deleteMany({ where: { id: CONTRACT_CAMPAIGNS[0] } });
    await expect(repo.findById(contractId(301))).resolves.toBeNull();
  });
});
