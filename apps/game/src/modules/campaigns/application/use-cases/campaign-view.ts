import type { Campaign } from '../../domain/campaign.js';
import { CampaignPolicy } from '../../domain/campaign-policy.js';
import { CampaignNotFoundError } from '../../domain/errors.js';
import { isUuid } from '../../domain/ids.js';
import type { CampaignMember, Membership } from '../../domain/membership.js';
import type { CampaignRepository } from '../ports/campaign.repository.js';

/** A campaign as one member sees it. Presentation shows the invite code to the GM only. */
export interface CampaignView {
  readonly campaign: Campaign;
  readonly myMembership: Membership;
  readonly members: readonly CampaignMember[];
}

/** The campaign and the actor's membership; "not found" for non-members and unknown ids. */
export async function loadForMember(
  campaigns: CampaignRepository,
  campaignId: string,
  userId: string,
): Promise<{ campaign: Campaign; membership: Membership }> {
  if (!isUuid(campaignId)) throw new CampaignNotFoundError();
  const membership = CampaignPolicy.requireMember(await campaigns.membershipOf(campaignId, userId));
  const campaign = await campaigns.findById(campaignId);
  if (!campaign) throw new CampaignNotFoundError();
  return { campaign, membership };
}

export async function viewOf(
  campaigns: CampaignRepository,
  campaign: Campaign,
  myMembership: Membership,
): Promise<CampaignView> {
  return { campaign, myMembership, members: await campaigns.members(campaign.id) };
}
