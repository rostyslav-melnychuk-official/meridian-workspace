import type { CampaignSummary, Membership } from '@meridian/api-schemas';
import type { Actor } from '@meridian/service-kit';

/** A member as `game` knows it: an id, not yet a name (identity has the profile). */
export interface GameCampaignMember {
  userId: string;
  membership: Membership;
  joinedAt: string;
}

/** A campaign as the caller sees it, before profiles are added. */
export interface GameCampaign {
  id: string;
  name: string;
  myMembership: Membership;
  /** GM first, then players by join time. */
  members: GameCampaignMember[];
  /** Only for the GM. */
  inviteCode?: string;
  createdAt: string;
}

export interface GameInvite {
  campaignId: string;
  campaignName: string;
  gmUserId: string;
  alreadyMember: boolean;
}

/**
 * The gateway's view of `game` (ADR-020). Every call acts for the actor, and `game` decides access:
 * errors (`CAMPAIGN_NOT_FOUND`, `CAMPAIGN_GM_REQUIRED`, …) reach ProblemDetailsFilter as gRPC errors.
 */
export abstract class GameClient {
  abstract listMyCampaigns(actor: Actor): Promise<CampaignSummary[]>;
  /** Needs `game.campaign.create`; the caller becomes the GM. */
  abstract createCampaign(actor: Actor, name: string): Promise<GameCampaign>;
  abstract getCampaign(actor: Actor, campaignId: string): Promise<GameCampaign>;
  abstract renameCampaign(actor: Actor, campaignId: string, name: string): Promise<GameCampaign>;
  /** The new code; the old one stops working. */
  abstract regenerateInviteCode(actor: Actor, campaignId: string): Promise<string>;
  abstract getInvite(actor: Actor, inviteCode: string): Promise<GameInvite>;
  /** Idempotent; returns the campaign id. */
  abstract joinCampaign(actor: Actor, inviteCode: string): Promise<string>;
  /** A player leaving (their own id) or the GM removing a player. */
  abstract removeMember(actor: Actor, campaignId: string, userId: string): Promise<void>;
}
