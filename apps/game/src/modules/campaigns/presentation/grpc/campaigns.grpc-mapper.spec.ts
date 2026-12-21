import { Membership } from '@meridian/contracts/game/v1/campaign_service';
import { describe, expect, it } from 'vitest';
import { Campaign } from '../../domain/campaign.js';
import { CampaignName } from '../../domain/campaign-name.js';
import { CampaignsGrpcMapper } from './campaigns.grpc-mapper.js';

const now = new Date('2026-12-21T10:00:00.000Z');
const { campaign, gm } = Campaign.create({
  id: 'c1',
  name: CampaignName.of('Нові герої'),
  inviteCode: 'secret-code',
  gmUserId: 'gm',
  now,
});
const player = { userId: 'p1', membership: 'player' as const, joinedAt: now };

describe('CampaignsGrpcMapper', () => {
  it('gives the GM the invite code', () => {
    expect(
      CampaignsGrpcMapper.campaign({ campaign, myMembership: 'gm', members: [gm, player] }),
    ).toEqual({
      id: 'c1',
      name: 'Нові герої',
      myMembership: Membership.MEMBERSHIP_GM,
      members: [
        { userId: 'gm', membership: Membership.MEMBERSHIP_GM, joinedAt: now },
        { userId: 'p1', membership: Membership.MEMBERSHIP_PLAYER, joinedAt: now },
      ],
      inviteCode: 'secret-code',
      createdAt: now,
    });
  });

  it('campaigns › Player does not see the invite link', () => {
    const proto = CampaignsGrpcMapper.campaign({
      campaign,
      myMembership: 'player',
      members: [gm, player],
    });

    expect(proto.myMembership).toBe(Membership.MEMBERSHIP_PLAYER);
    expect(proto).not.toHaveProperty('inviteCode');
  });

  it('maps summaries and invite previews', () => {
    expect(
      CampaignsGrpcMapper.summary({ campaign, myMembership: 'player', memberCount: 3 }),
    ).toEqual({ id: 'c1', name: 'Нові герої', myMembership: 2, memberCount: 3 });
    expect(CampaignsGrpcMapper.invite({ campaign, gmUserId: 'gm', alreadyMember: false })).toEqual({
      campaignId: 'c1',
      campaignName: 'Нові герої',
      gmUserId: 'gm',
      alreadyMember: false,
    });
  });
});
