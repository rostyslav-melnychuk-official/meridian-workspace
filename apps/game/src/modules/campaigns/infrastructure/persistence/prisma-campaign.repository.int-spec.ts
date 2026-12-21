import { Test, type TestingModule } from '@nestjs/testing';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { startTestDatabase, type TestDatabase } from '../../../../../test/support/postgres.js';
import { DatabaseModule } from '../../../../infrastructure/database/database.module.js';
import { PrismaService } from '../../../../infrastructure/database/prisma.service.js';
import { campaignRepositoryContract } from '../../application/ports/__contracts__/campaign-repository.contract.js';
import { Campaign } from '../../domain/campaign.js';
import { CampaignName } from '../../domain/campaign-name.js';
import type { Membership } from '../../domain/membership.js';
import { PrismaCampaignRepository } from './prisma-campaign.repository.js';

let db: TestDatabase;
let moduleRef: TestingModule;

beforeAll(async () => {
  db = await startTestDatabase();
  moduleRef = await Test.createTestingModule({
    imports: [DatabaseModule.forRoot({ url: db.url })],
    providers: [PrismaCampaignRepository],
  }).compile();
  await moduleRef.init();
});

beforeEach(async () => {
  await moduleRef.get(PrismaService).$executeRaw`TRUNCATE "campaign_member", "campaign" CASCADE`;
});

afterAll(async () => {
  await moduleRef.close();
  await db.stop();
});

campaignRepositoryContract(() => Promise.resolve(moduleRef.get(PrismaCampaignRepository)));

describe('PrismaCampaignRepository against Postgres', () => {
  const now = new Date('2026-12-21T10:00:00.000Z');
  const id = (n: number) => `00000000-0000-7000-8000-${n.toString().padStart(12, '0')}`;
  const newCampaign = () =>
    Campaign.create({
      id: id(1),
      name: CampaignName.of('Meridian'),
      inviteCode: 'code-1',
      gmUserId: id(100),
      now,
    });

  it('leaves one row when two joins of the same user run at once', async () => {
    const repo = moduleRef.get(PrismaCampaignRepository);
    const { campaign, gm } = newCampaign();
    await repo.create(campaign, gm);

    await Promise.all(Array.from({ length: 5 }, () => repo.addPlayerIfAbsent(id(1), id(200), now)));

    expect((await repo.members(id(1))).filter((m) => m.userId === id(200))).toHaveLength(1);
  });

  it('keeps no campaign when its GM row is refused', async () => {
    const repo = moduleRef.get(PrismaCampaignRepository);
    const { campaign, gm } = newCampaign();

    await expect(
      repo.create(campaign, { ...gm, membership: 'owner' as Membership }),
    ).rejects.toThrow();

    await expect(repo.findById(id(1))).resolves.toBeNull();
  });

  it('refuses a second GM for one campaign', async () => {
    const { campaign, gm } = newCampaign();
    await moduleRef.get(PrismaCampaignRepository).create(campaign, gm);

    await expect(
      moduleRef.get(PrismaService).campaignMember.create({
        data: { campaignId: id(1), userId: id(101), membership: 'gm', joinedAt: now },
      }),
    ).rejects.toThrow();
  });
});
