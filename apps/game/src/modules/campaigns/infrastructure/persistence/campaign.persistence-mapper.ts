import type {
  Campaign as CampaignRow,
  CampaignMember as CampaignMemberRow,
} from '../../../../generated/prisma/client.js';
import { Campaign } from '../../domain/campaign.js';
import { CampaignName } from '../../domain/campaign-name.js';
import type { CampaignMember, Membership } from '../../domain/membership.js';

/** Prisma rows ↔ domain. Rows never leave the persistence adapter. */
export const CampaignPersistenceMapper = {
  campaignToDomain(row: CampaignRow): Campaign {
    return Campaign.restore({
      id: row.id,
      name: CampaignName.restore(row.name),
      inviteCode: row.inviteCode,
      createdBy: row.createdBy,
      createdAt: row.createdAt,
    });
  },

  campaignToRow(campaign: Campaign) {
    return {
      id: campaign.id,
      name: campaign.name,
      inviteCode: campaign.inviteCode,
      createdBy: campaign.createdBy,
      createdAt: campaign.createdAt,
    };
  },

  memberToDomain(row: CampaignMemberRow): CampaignMember {
    return {
      userId: row.userId,
      membership: CampaignPersistenceMapper.membership(row.membership),
      joinedAt: row.joinedAt,
    };
  },

  memberToRow(campaignId: string, member: CampaignMember) {
    return {
      campaignId,
      userId: member.userId,
      membership: member.membership,
      joinedAt: member.joinedAt,
    };
  },

  /** The column has a check constraint, so anything else means a broken database. */
  membership(value: string): Membership {
    if (value === 'gm' || value === 'player') return value;
    throw new Error(`unexpected membership in the database: ${value}`);
  },
};
