import {
  Membership as MembershipProto,
  type Campaign as CampaignProto,
  type CampaignSummary,
  type GetInviteResponse,
} from '@meridian/contracts/game/v1/campaign_service';
import type { CampaignListing } from '../../application/ports/campaign.repository.js';
import type { CampaignView } from '../../application/use-cases/campaign-view.js';
import type { InvitePreview } from '../../application/use-cases/get-invite.use-case.js';
import type { Membership } from '../../domain/membership.js';

/** Domain → proto for the campaign RPCs. */
export const CampaignsGrpcMapper = {
  membership(membership: Membership): MembershipProto {
    return membership === 'gm' ? MembershipProto.MEMBERSHIP_GM : MembershipProto.MEMBERSHIP_PLAYER;
  },

  /** The campaign as the actor sees it: the invite code only when they are its GM. */
  campaign(view: CampaignView): CampaignProto {
    return {
      id: view.campaign.id,
      name: view.campaign.name,
      myMembership: CampaignsGrpcMapper.membership(view.myMembership),
      members: view.members.map((m) => ({
        userId: m.userId,
        membership: CampaignsGrpcMapper.membership(m.membership),
        joinedAt: m.joinedAt,
      })),
      ...(view.myMembership === 'gm' ? { inviteCode: view.campaign.inviteCode } : {}),
      createdAt: view.campaign.createdAt,
    };
  },

  summary(listing: CampaignListing): CampaignSummary {
    return {
      id: listing.campaign.id,
      name: listing.campaign.name,
      myMembership: CampaignsGrpcMapper.membership(listing.myMembership),
      memberCount: listing.memberCount,
    };
  },

  invite(preview: InvitePreview): GetInviteResponse {
    return {
      campaignId: preview.campaign.id,
      campaignName: preview.campaign.name,
      gmUserId: preview.gmUserId,
      alreadyMember: preview.alreadyMember,
    };
  },
};
