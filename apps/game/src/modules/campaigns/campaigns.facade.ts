/**
 * What other modules of `game` may ask the campaigns module (backend-architecture rule 5). The
 * `characters` module reads membership only through this, never campaigns' tables.
 */
export abstract class CampaignsFacade {
  /**
   * The user's relationship to the campaign: 'gm', 'player', or null when they aren't a member or
   * the campaign doesn't exist (the two look the same, ADR-020).
   */
  abstract membershipOf(campaignId: string, userId: string): Promise<'gm' | 'player' | null>;

  /** The user ids of the campaign's current players (not the GM); empty for an unknown campaign. */
  abstract playerIds(campaignId: string): Promise<ReadonlySet<string>>;
}
