import {
  CampaignGmRequiredError,
  CampaignNotFoundError,
  GmCannotLeaveError,
  MemberNotFoundError,
} from './errors.js';
import type { CampaignMember, Membership } from './membership.js';

/**
 * Who may do what in one campaign (ADR-020). Decided by the actor's membership only: no
 * permission, the admin's included, gives access to a campaign the actor isn't a member of.
 */
export const CampaignPolicy = {
  /** A member sees the campaign; anyone else gets "not found", as if it didn't exist. */
  requireMember(membership: Membership | null): Membership {
    if (membership === null) throw new CampaignNotFoundError();
    return membership;
  },

  /** Renaming and regenerating the invite code: the GM only. */
  requireGm(membership: Membership | null): void {
    if (CampaignPolicy.requireMember(membership) !== 'gm') throw new CampaignGmRequiredError();
  },

  /**
   * Removing `target`: the GM removes any player, a player removes only themselves (leaving). The
   * GM never leaves. A player asking about anyone else learns nothing about them.
   */
  requireCanRemove(
    actor: { userId: string; membership: Membership | null },
    targetUserId: string,
    target: CampaignMember | null,
  ): void {
    const membership = CampaignPolicy.requireMember(actor.membership);
    if (membership === 'player' && targetUserId !== actor.userId) {
      throw new CampaignGmRequiredError();
    }
    if (target === null) throw new MemberNotFoundError();
    if (target.membership === 'gm') throw new GmCannotLeaveError();
  },
};
