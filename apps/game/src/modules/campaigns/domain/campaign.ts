import { CampaignName } from './campaign-name.js';
import type { CampaignMember } from './membership.js';

export interface CampaignProps {
  readonly id: string;
  readonly name: CampaignName;
  /** The invite link's code. Never log it. */
  readonly inviteCode: string;
  /** The creator: the campaign's GM. */
  readonly createdBy: string;
  readonly createdAt: Date;
}

/** A campaign: a name, its GM and an invite code (campaigns spec). Members are kept beside it. */
export class Campaign {
  private constructor(private readonly props: CampaignProps) {}

  /** A new campaign and its GM, the creator, as its only member. */
  static create(input: {
    id: string;
    name: CampaignName;
    inviteCode: string;
    gmUserId: string;
    now: Date;
  }): { campaign: Campaign; gm: CampaignMember } {
    const campaign = new Campaign({
      id: input.id,
      name: input.name,
      inviteCode: input.inviteCode,
      createdBy: input.gmUserId,
      createdAt: input.now,
    });
    return { campaign, gm: { userId: input.gmUserId, membership: 'gm', joinedAt: input.now } };
  }

  static restore(props: CampaignProps): Campaign {
    return new Campaign(props);
  }

  renamed(name: CampaignName): Campaign {
    return new Campaign({ ...this.props, name });
  }

  withInviteCode(inviteCode: string): Campaign {
    return new Campaign({ ...this.props, inviteCode });
  }

  get id(): string {
    return this.props.id;
  }
  get name(): string {
    return this.props.name.value;
  }
  get inviteCode(): string {
    return this.props.inviteCode;
  }
  get createdBy(): string {
    return this.props.createdBy;
  }
  get createdAt(): Date {
    return this.props.createdAt;
  }
}
