import type { Campaign } from '../../domain/campaign.js';
import type { CampaignMember, Membership } from '../../domain/membership.js';

/** One campaign as listed for a member. */
export interface CampaignListing {
  readonly campaign: Campaign;
  readonly myMembership: Membership;
  readonly memberCount: number;
}

/** Campaigns and their members (game database). Ids are UUIDs. */
export abstract class CampaignRepository {
  /** Stores a new campaign with its GM, both or neither. */
  abstract create(campaign: Campaign, gm: CampaignMember): Promise<void>;

  abstract findById(id: string): Promise<Campaign | null>;

  /** The campaign whose current invite code this is. */
  abstract findByInviteCode(code: string): Promise<Campaign | null>;

  /** The campaigns `userId` is a member of, by name (then id), with member counts. */
  abstract listForUser(userId: string): Promise<CampaignListing[]>;

  /** `userId`'s membership of the campaign; null when they aren't a member. */
  abstract membershipOf(campaignId: string, userId: string): Promise<Membership | null>;

  /** The campaign's members, GM first, then players by join time. */
  abstract members(campaignId: string): Promise<CampaignMember[]>;

  /** Saves a renamed campaign or a new invite code. */
  abstract update(campaign: Campaign): Promise<void>;

  /** Adds `userId` as a player unless they are already a member, whose membership stays. */
  abstract addPlayerIfAbsent(campaignId: string, userId: string, joinedAt: Date): Promise<void>;

  /** Removes a player. Never removes the GM; removing a non-member does nothing. */
  abstract removePlayer(campaignId: string, userId: string): Promise<void>;
}
