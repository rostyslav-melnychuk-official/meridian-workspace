import type { CampaignDetail, CampaignSummary, Membership } from '@meridian/api-schemas';
import { appPaths } from '../../../shared/lib/app-paths';
import { contentLang } from '../../../shared/lib/content-lang';
import type { MessageId } from '../../../shared/i18n';

const MEMBERSHIP_LABEL: Record<Membership, MessageId> = {
  gm: 'campaigns.membership.gm',
  player: 'campaigns.membership.player',
};

/** One card on the Campaigns screen. Names are shown as written. */
export interface CampaignCardView {
  id: string;
  name: string;
  nameLang: string | undefined;
  href: string;
  isGm: boolean;
  membershipLabelId: MessageId;
  memberCount: number;
}

export function toCampaignCard(campaign: CampaignSummary): CampaignCardView {
  return {
    id: campaign.id,
    name: campaign.name,
    nameLang: contentLang(campaign.name),
    href: appPaths.campaign(campaign.id),
    isGm: campaign.myMembership === 'gm',
    membershipLabelId: MEMBERSHIP_LABEL[campaign.myMembership],
    memberCount: campaign.memberCount,
  };
}

export interface MemberView {
  userId: string;
  displayName: string;
  nameLang: string | undefined;
  avatarUrl: string | undefined;
  isGm: boolean;
  membershipLabelId: MessageId;
  isMe: boolean;
  /** The viewer is the GM and this is a player: show "Remove". Display only; game decides. */
  canRemove: boolean;
}

export interface CampaignView {
  id: string;
  name: string;
  nameLang: string | undefined;
  isGm: boolean;
  /** GM first, then players by join time, as the server sends them. */
  members: MemberView[];
  /** The full link to share; only the GM gets one. */
  inviteUrl: string | null;
}

/** A campaign as the viewer (`myId`) sees it; `origin` builds the invite link. */
export function toCampaignView(
  campaign: CampaignDetail,
  myId: string | undefined,
  origin: string,
): CampaignView {
  const isGm = campaign.myMembership === 'gm';
  return {
    id: campaign.id,
    name: campaign.name,
    nameLang: contentLang(campaign.name),
    isGm,
    members: campaign.members.map((member) => ({
      userId: member.userId,
      displayName: member.displayName,
      nameLang: contentLang(member.displayName),
      avatarUrl: member.avatarUrl,
      isGm: member.membership === 'gm',
      membershipLabelId: MEMBERSHIP_LABEL[member.membership],
      isMe: member.userId === myId,
      canRemove: isGm && member.membership === 'player',
    })),
    inviteUrl: campaign.inviteCode ? inviteUrl(origin, campaign.inviteCode) : null,
  };
}

/** `<origin>/join/<code>`: what the GM shares. */
export function inviteUrl(origin: string, code: string): string {
  return `${origin}${appPaths.join(code)}`;
}
