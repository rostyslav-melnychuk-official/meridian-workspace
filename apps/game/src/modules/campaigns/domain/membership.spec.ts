import { describe, expect, it } from 'vitest';
import { byGmThenJoinTime, type CampaignMember } from './membership.js';

const at = (minute: number) => new Date(Date.UTC(2026, 11, 21, 10, minute));

describe('byGmThenJoinTime', () => {
  it('puts the GM first, then players by join time, then by id', () => {
    const members: CampaignMember[] = [
      { userId: 'p2', membership: 'player', joinedAt: at(5) },
      { userId: 'p1b', membership: 'player', joinedAt: at(1) },
      { userId: 'gm', membership: 'gm', joinedAt: at(9) },
      { userId: 'p1a', membership: 'player', joinedAt: at(1) },
    ];

    expect([...members].sort(byGmThenJoinTime).map((m) => m.userId)).toEqual([
      'gm',
      'p1a',
      'p1b',
      'p2',
    ]);
  });
});
