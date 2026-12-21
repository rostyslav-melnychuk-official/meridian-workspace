import type { CampaignDetail, InvitePreview } from '@meridian/api-schemas';
import type { Actor } from '@meridian/service-kit';
import { Injectable } from '@nestjs/common';
import type { GameCampaign, GameInvite } from '../../../../infrastructure/game/game.client.js';
import { IdentityClient } from '../../../../infrastructure/identity/identity.client.js';

/** Shown for a member identity has no profile for (design §8). */
export const UNKNOWN_USER = 'Unknown user';

/**
 * Read-only composition: what `game` answered, with names and avatars from identity
 * (GetUserProfiles, until a local copy exists; ADR-005). Never an email.
 */
@Injectable()
export class CampaignViews {
  constructor(private readonly identity: IdentityClient) {}

  async detail(actor: Actor, campaign: GameCampaign): Promise<CampaignDetail> {
    const profiles = await this.profilesOf(
      actor,
      campaign.members.map((m) => m.userId),
    );
    return {
      id: campaign.id,
      name: campaign.name,
      myMembership: campaign.myMembership,
      members: campaign.members.map((member) => {
        const profile = profiles.get(member.userId);
        return {
          userId: member.userId,
          displayName: profile?.displayName ?? UNKNOWN_USER,
          ...(profile?.avatarUrl ? { avatarUrl: profile.avatarUrl } : {}),
          membership: member.membership,
          joinedAt: member.joinedAt,
        };
      }),
      ...(campaign.inviteCode ? { inviteCode: campaign.inviteCode } : {}),
      createdAt: campaign.createdAt,
    };
  }

  async invitePreview(actor: Actor, invite: GameInvite): Promise<InvitePreview> {
    const profiles = await this.profilesOf(actor, [invite.gmUserId]);
    return {
      campaignId: invite.campaignId,
      campaignName: invite.campaignName,
      gmDisplayName: profiles.get(invite.gmUserId)?.displayName ?? UNKNOWN_USER,
      alreadyMember: invite.alreadyMember,
    };
  }

  private async profilesOf(actor: Actor, userIds: string[]) {
    const profiles = await this.identity.getUserProfiles(actor, [...new Set(userIds)]);
    return new Map(profiles.map((p) => [p.id, p]));
  }
}
