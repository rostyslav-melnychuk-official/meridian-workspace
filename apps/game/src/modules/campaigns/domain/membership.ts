/** A user's relationship to one campaign (ADR-020): a relationship, never a permission. */
export type Membership = 'gm' | 'player';

/** One member of a campaign. */
export interface CampaignMember {
  readonly userId: string;
  readonly membership: Membership;
  readonly joinedAt: Date;
}

/** GM first, then players by when they joined (then by id, so the order is stable). */
export function byGmThenJoinTime(a: CampaignMember, b: CampaignMember): number {
  if (a.membership !== b.membership) return a.membership === 'gm' ? -1 : 1;
  return a.joinedAt.getTime() - b.joinedAt.getTime() || a.userId.localeCompare(b.userId);
}
