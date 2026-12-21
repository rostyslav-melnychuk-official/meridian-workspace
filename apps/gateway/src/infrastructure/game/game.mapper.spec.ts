import { Membership } from '@meridian/contracts/game/v1/campaign_service';
import { describe, expect, it } from 'vitest';
import { GameMapper } from './game.mapper.js';

const created = new Date('2026-12-21T10:00:00.000Z');
const campaign = {
  id: 'c1',
  name: 'Нові герої',
  myMembership: Membership.MEMBERSHIP_GM,
  members: [
    { userId: 'gm', membership: Membership.MEMBERSHIP_GM, joinedAt: created },
    { userId: 'p1', membership: Membership.MEMBERSHIP_PLAYER, joinedAt: created },
  ],
  inviteCode: 'code',
  createdAt: created,
};

describe('GameMapper', () => {
  it('maps a campaign with members, memberships and ISO times', () => {
    expect(GameMapper.toCampaign(campaign)).toEqual({
      id: 'c1',
      name: 'Нові герої',
      myMembership: 'gm',
      members: [
        { userId: 'gm', membership: 'gm', joinedAt: '2026-12-21T10:00:00.000Z' },
        { userId: 'p1', membership: 'player', joinedAt: '2026-12-21T10:00:00.000Z' },
      ],
      inviteCode: 'code',
      createdAt: '2026-12-21T10:00:00.000Z',
    });
  });

  it('leaves out an invite code game did not send', () => {
    const { inviteCode: _code, ...forPlayer } = campaign;
    expect(
      GameMapper.toCampaign({ ...forPlayer, myMembership: Membership.MEMBERSHIP_PLAYER }),
    ).not.toHaveProperty('inviteCode');
  });

  it('rejects a response without a campaign, a time or a known membership', () => {
    expect(() => GameMapper.toCampaign(undefined)).toThrow(/no campaign/);
    expect(() => GameMapper.toCampaign({ ...campaign, createdAt: undefined })).toThrow(
      /created_at/,
    );
    expect(() =>
      GameMapper.toCampaign({ ...campaign, myMembership: Membership.MEMBERSHIP_UNSPECIFIED }),
    ).toThrow(/membership/);
  });

  it('maps the campaign list, and a missing list as none', () => {
    expect(
      GameMapper.toCampaignSummaries({
        campaigns: [
          { id: 'c1', name: 'A', myMembership: Membership.MEMBERSHIP_PLAYER, memberCount: 3 },
        ],
      }),
    ).toEqual([{ id: 'c1', name: 'A', myMembership: 'player', memberCount: 3 }]);
    expect(GameMapper.toCampaignSummaries({} as { campaigns: [] })).toEqual([]);
  });

  it('maps an invite', () => {
    expect(
      GameMapper.toInvite({
        campaignId: 'c1',
        campaignName: 'A',
        gmUserId: 'gm',
        alreadyMember: false,
      }),
    ).toEqual({ campaignId: 'c1', campaignName: 'A', gmUserId: 'gm', alreadyMember: false });
  });
});
