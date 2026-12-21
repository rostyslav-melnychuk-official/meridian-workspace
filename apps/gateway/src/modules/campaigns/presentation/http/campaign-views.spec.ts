import { Actor } from '@meridian/service-kit';
import { describe, expect, it } from 'vitest';
import type { GameCampaign } from '../../../../infrastructure/game/game.client.js';
import type {
  IdentityClient,
  UserProfile,
} from '../../../../infrastructure/identity/identity.client.js';
import { CampaignViews, UNKNOWN_USER } from './campaign-views.js';

const actor = new Actor('gm', []);
const campaign: GameCampaign = {
  id: 'c1',
  name: 'Нові герої',
  myMembership: 'gm',
  members: [
    { userId: 'gm', membership: 'gm', joinedAt: '2026-12-21T10:00:00.000Z' },
    { userId: 'gone', membership: 'player', joinedAt: '2026-12-21T11:00:00.000Z' },
  ],
  inviteCode: 'code',
  createdAt: '2026-12-21T10:00:00.000Z',
};

function viewsWith(profiles: UserProfile[]) {
  const asked: (readonly string[])[] = [];
  const identity = {
    getUserProfiles: (_actor: Actor, ids: readonly string[]) => {
      asked.push(ids);
      return Promise.resolve(profiles.filter((p) => ids.includes(p.id)));
    },
  } as unknown as IdentityClient;
  return { views: new CampaignViews(identity), asked };
}

describe('CampaignViews', () => {
  it('names members from their profiles, and "Unknown user" for an id with no profile', async () => {
    const { views, asked } = viewsWith([
      { id: 'gm', displayName: 'Майстер', avatarUrl: 'https://x/a' },
    ]);

    const detail = await views.detail(actor, campaign);

    expect(asked).toEqual([['gm', 'gone']]);
    expect(detail.members).toEqual([
      {
        userId: 'gm',
        displayName: 'Майстер',
        avatarUrl: 'https://x/a',
        membership: 'gm',
        joinedAt: '2026-12-21T10:00:00.000Z',
      },
      {
        userId: 'gone',
        displayName: UNKNOWN_USER,
        membership: 'player',
        joinedAt: '2026-12-21T11:00:00.000Z',
      },
    ]);
    expect(detail.inviteCode).toBe('code');
  });

  it('keeps out an invite code game did not send', async () => {
    const { inviteCode: _code, ...forPlayer } = campaign;
    const { views } = viewsWith([]);

    expect(await views.detail(actor, { ...forPlayer, myMembership: 'player' })).not.toHaveProperty(
      'inviteCode',
    );
  });

  it("previews an invite with the GM's name", async () => {
    const { views } = viewsWith([{ id: 'gm', displayName: 'Майстер' }]);
    const invite = { campaignId: 'c1', campaignName: 'A', gmUserId: 'gm', alreadyMember: true };

    expect(await views.invitePreview(actor, invite)).toEqual({
      campaignId: 'c1',
      campaignName: 'A',
      gmDisplayName: 'Майстер',
      alreadyMember: true,
    });
    expect((await viewsWith([]).views.invitePreview(actor, invite)).gmDisplayName).toBe(
      UNKNOWN_USER,
    );
  });
});
