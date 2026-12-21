import type { CampaignSummary, Membership } from '@meridian/api-schemas';
import {
  Membership as MembershipProto,
  type Campaign as CampaignProto,
  type CampaignMember as CampaignMemberProto,
  type GetInviteResponse,
  type ListMyCampaignsResponse,
} from '@meridian/contracts/game/v1/campaign_service';
import type { GameCampaign, GameCampaignMember, GameInvite } from './game.client.js';

/** See identity.mapper.ts: proto-loader leaves an empty repeated field out. */
function repeated<T>(list: readonly T[] | undefined): readonly T[] {
  return list ?? [];
}

function membership(value: MembershipProto): Membership {
  switch (value) {
    case MembershipProto.MEMBERSHIP_GM:
      return 'gm';
    case MembershipProto.MEMBERSHIP_PLAYER:
      return 'player';
    default:
      throw new Error(`game sent an unknown membership: ${String(value)}`);
  }
}

function iso(time: Date | undefined, field: string): string {
  if (!time) throw new Error(`game response has no ${field}`);
  return time.toISOString();
}

/** proto → the gateway's game types. Proto types never reach controllers. */
export const GameMapper = {
  toCampaignSummaries(res: ListMyCampaignsResponse): CampaignSummary[] {
    return repeated(res.campaigns).map((c) => ({
      id: c.id,
      name: c.name,
      myMembership: membership(c.myMembership),
      memberCount: c.memberCount,
    }));
  },

  toMember(member: CampaignMemberProto): GameCampaignMember {
    return {
      userId: member.userId,
      membership: membership(member.membership),
      joinedAt: iso(member.joinedAt, 'joined_at'),
    };
  },

  toCampaign(campaign: CampaignProto | undefined): GameCampaign {
    if (!campaign) throw new Error('game response has no campaign');
    return {
      id: campaign.id,
      name: campaign.name,
      myMembership: membership(campaign.myMembership),
      members: repeated(campaign.members).map((m) => GameMapper.toMember(m)),
      ...(campaign.inviteCode ? { inviteCode: campaign.inviteCode } : {}),
      createdAt: iso(campaign.createdAt, 'created_at'),
    };
  },

  toInvite(res: GetInviteResponse): GameInvite {
    return {
      campaignId: res.campaignId,
      campaignName: res.campaignName,
      gmUserId: res.gmUserId,
      alreadyMember: res.alreadyMember,
    };
  },
};
