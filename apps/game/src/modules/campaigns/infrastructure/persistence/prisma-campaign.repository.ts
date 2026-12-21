import { TransactionHost } from '@nestjs-cls/transactional';
import type { TransactionalAdapterPrisma } from '@nestjs-cls/transactional-adapter-prisma';
import { Injectable } from '@nestjs/common';
import type { PrismaService } from '../../../../infrastructure/database/prisma.service.js';
import {
  CampaignRepository,
  type CampaignListing,
} from '../../application/ports/campaign.repository.js';
import type { Campaign } from '../../domain/campaign.js';
import { byGmThenJoinTime, type CampaignMember, type Membership } from '../../domain/membership.js';
import { CampaignPersistenceMapper as M } from './campaign.persistence-mapper.js';

/** Campaigns and members in game's Postgres (ADR-020). */
@Injectable()
export class PrismaCampaignRepository extends CampaignRepository {
  constructor(private readonly txHost: TransactionHost<TransactionalAdapterPrisma<PrismaService>>) {
    super();
  }

  async create(campaign: Campaign, gm: CampaignMember): Promise<void> {
    await this.txHost.withTransaction(async () => {
      await this.txHost.tx.campaign.create({ data: M.campaignToRow(campaign) });
      await this.txHost.tx.campaignMember.create({ data: M.memberToRow(campaign.id, gm) });
    });
  }

  async findById(id: string): Promise<Campaign | null> {
    const row = await this.txHost.tx.campaign.findUnique({ where: { id } });
    return row ? M.campaignToDomain(row) : null;
  }

  async findByInviteCode(code: string): Promise<Campaign | null> {
    const row = await this.txHost.tx.campaign.findUnique({ where: { inviteCode: code } });
    return row ? M.campaignToDomain(row) : null;
  }

  async listForUser(userId: string): Promise<CampaignListing[]> {
    const rows = await this.txHost.tx.campaignMember.findMany({
      where: { userId },
      include: { campaign: { include: { _count: { select: { members: true } } } } },
    });
    // Sorted here, not in SQL, so the order follows the same locale rules as the fake (Cyrillic
    // and Latin names together) whatever the database collation.
    return rows
      .map((row) => ({
        campaign: M.campaignToDomain(row.campaign),
        myMembership: M.membership(row.membership),
        memberCount: row.campaign._count.members,
      }))
      .sort(
        (a, b) =>
          a.campaign.name.localeCompare(b.campaign.name) ||
          a.campaign.id.localeCompare(b.campaign.id),
      );
  }

  async membershipOf(campaignId: string, userId: string): Promise<Membership | null> {
    const row = await this.txHost.tx.campaignMember.findUnique({
      where: { campaignId_userId: { campaignId, userId } },
      select: { membership: true },
    });
    return row ? M.membership(row.membership) : null;
  }

  async members(campaignId: string): Promise<CampaignMember[]> {
    const rows = await this.txHost.tx.campaignMember.findMany({ where: { campaignId } });
    return rows.map((row) => M.memberToDomain(row)).sort(byGmThenJoinTime);
  }

  async update(campaign: Campaign): Promise<void> {
    await this.txHost.tx.campaign.updateMany({
      where: { id: campaign.id },
      data: { name: campaign.name, inviteCode: campaign.inviteCode },
    });
  }

  async addPlayerIfAbsent(campaignId: string, userId: string, joinedAt: Date): Promise<void> {
    // ON CONFLICT DO NOTHING: an existing member, GM or player, keeps their row as it was, and two
    // joins at once leave one row.
    await this.txHost.tx.campaignMember.createMany({
      data: [{ campaignId, userId, membership: 'player', joinedAt }],
      skipDuplicates: true,
    });
  }

  async removePlayer(campaignId: string, userId: string): Promise<void> {
    await this.txHost.tx.campaignMember.deleteMany({
      where: { campaignId, userId, membership: 'player' },
    });
  }
}
