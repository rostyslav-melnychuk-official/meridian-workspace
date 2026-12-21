import { Campaign } from '../../../domain/campaign.js';
import {
  byGmThenJoinTime,
  type CampaignMember,
  type Membership,
} from '../../../domain/membership.js';
import { CampaignRepository, type CampaignListing } from '../campaign.repository.js';

/** CampaignRepository in memory, for use-case tests; passes the same contract as Prisma. */
export class InMemoryCampaignRepository extends CampaignRepository {
  readonly campaigns = new Map<string, Campaign>();
  /** campaign id → user id → member */
  readonly memberships = new Map<string, Map<string, CampaignMember>>();

  create(campaign: Campaign, gm: CampaignMember): Promise<void> {
    if ([...this.campaigns.values()].some((c) => c.inviteCode === campaign.inviteCode)) {
      return Promise.reject(new Error('invite code already used'));
    }
    this.campaigns.set(campaign.id, campaign);
    this.memberships.set(campaign.id, new Map([[gm.userId, gm]]));
    return Promise.resolve();
  }

  findById(id: string): Promise<Campaign | null> {
    return Promise.resolve(this.campaigns.get(id) ?? null);
  }

  findByInviteCode(code: string): Promise<Campaign | null> {
    return Promise.resolve([...this.campaigns.values()].find((c) => c.inviteCode === code) ?? null);
  }

  listForUser(userId: string): Promise<CampaignListing[]> {
    const listings = [...this.campaigns.values()].flatMap((campaign): CampaignListing[] => {
      const members = this.memberships.get(campaign.id) ?? new Map<string, CampaignMember>();
      const mine = members.get(userId);
      return mine ? [{ campaign, myMembership: mine.membership, memberCount: members.size }] : [];
    });
    return Promise.resolve(
      listings.sort(
        (a, b) =>
          a.campaign.name.localeCompare(b.campaign.name) ||
          a.campaign.id.localeCompare(b.campaign.id),
      ),
    );
  }

  membershipOf(campaignId: string, userId: string): Promise<Membership | null> {
    return Promise.resolve(this.memberships.get(campaignId)?.get(userId)?.membership ?? null);
  }

  members(campaignId: string): Promise<CampaignMember[]> {
    const members = [...(this.memberships.get(campaignId)?.values() ?? [])];
    return Promise.resolve(members.sort(byGmThenJoinTime));
  }

  update(campaign: Campaign): Promise<void> {
    if (this.campaigns.has(campaign.id)) this.campaigns.set(campaign.id, campaign);
    return Promise.resolve();
  }

  addPlayerIfAbsent(campaignId: string, userId: string, joinedAt: Date): Promise<void> {
    const members = this.memberships.get(campaignId);
    if (members && !members.has(userId)) {
      members.set(userId, { userId, membership: 'player', joinedAt });
    }
    return Promise.resolve();
  }

  removePlayer(campaignId: string, userId: string): Promise<void> {
    const members = this.memberships.get(campaignId);
    if (members?.get(userId)?.membership === 'player') members.delete(userId);
    return Promise.resolve();
  }
}
