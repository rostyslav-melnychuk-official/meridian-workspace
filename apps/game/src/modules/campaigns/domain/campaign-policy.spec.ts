import { describe, expect, it } from 'vitest';
import { CampaignPolicy } from './campaign-policy.js';
import type { CampaignMember } from './membership.js';

const now = new Date('2026-12-21T10:00:00.000Z');
const gm: CampaignMember = { userId: 'gm', membership: 'gm', joinedAt: now };
const p1: CampaignMember = { userId: 'p1', membership: 'player', joinedAt: now };

const code = (fn: () => unknown): string | undefined => {
  try {
    fn();
    return undefined;
  } catch (e) {
    return (e as { code: string }).code;
  }
};

describe('CampaignPolicy', () => {
  it('lets members see a campaign and hides it from everyone else', () => {
    expect(CampaignPolicy.requireMember('gm')).toBe('gm');
    expect(CampaignPolicy.requireMember('player')).toBe('player');
    expect(code(() => CampaignPolicy.requireMember(null))).toBe('CAMPAIGN_NOT_FOUND');
  });

  it('lets only the GM manage the campaign', () => {
    expect(
      code(() => {
        CampaignPolicy.requireGm('gm');
      }),
    ).toBeUndefined();
    expect(
      code(() => {
        CampaignPolicy.requireGm('player');
      }),
    ).toBe('CAMPAIGN_GM_REQUIRED');
    expect(
      code(() => {
        CampaignPolicy.requireGm(null);
      }),
    ).toBe('CAMPAIGN_NOT_FOUND');
  });

  it.each([
    ['GM removes a player', { userId: 'gm', membership: 'gm' }, 'p1', p1, undefined],
    ['player leaves', { userId: 'p1', membership: 'player' }, 'p1', p1, undefined],
    [
      'player removes another',
      { userId: 'p1', membership: 'player' },
      'p2',
      null,
      'CAMPAIGN_GM_REQUIRED',
    ],
    [
      'player removes the GM',
      { userId: 'p1', membership: 'player' },
      'gm',
      gm,
      'CAMPAIGN_GM_REQUIRED',
    ],
    ['GM leaves', { userId: 'gm', membership: 'gm' }, 'gm', gm, 'GM_CANNOT_LEAVE'],
    ['GM removes a non-member', { userId: 'gm', membership: 'gm' }, 'x', null, 'MEMBER_NOT_FOUND'],
    ['non-member removes', { userId: 'x', membership: null }, 'p1', p1, 'CAMPAIGN_NOT_FOUND'],
  ] as const)('removal: %s', (_name, actor, targetId, target, expected) => {
    expect(
      code(() => {
        CampaignPolicy.requireCanRemove(actor, targetId, target);
      }),
    ).toBe(expected);
  });
});
