import { describe, expect, it } from 'vitest';
import { aCampaignDetail, aCampaignSummary, CAMPAIGN_ID, GM_ID } from '../../../test/fixtures';
import { inviteUrl, toCampaignCard, toCampaignView } from './campaigns';

const ORIGIN = 'https://meridian.example';

describe('campaign views', () => {
  it('maps a card with its link, membership label and the name language', () => {
    expect(toCampaignCard(aCampaignSummary())).toEqual({
      id: CAMPAIGN_ID,
      name: 'Нові герої',
      nameLang: 'uk',
      href: `/campaigns/${CAMPAIGN_ID}`,
      isGm: false,
      membershipLabelId: 'campaigns.membership.player',
      memberCount: 3,
    });
    expect(toCampaignCard(aCampaignSummary({ name: 'Meridian' })).nameLang).toBeUndefined();
  });

  it('gives the GM the invite link and "Remove" on players only', () => {
    const view = toCampaignView(aCampaignDetail(), GM_ID, ORIGIN);

    expect(view.inviteUrl).toBe(`${ORIGIN}/join/Ab3_dE-fGh1jK2lM3nO4pQ`);
    expect(view.members.map((m) => [m.displayName, m.isGm, m.isMe, m.canRemove])).toEqual([
      ['Ростислав', true, true, false],
      ['Чемпіон Сили', false, false, true],
      ['Rookie', false, false, true],
    ]);
  });

  it('campaigns › Player does not see the invite link', () => {
    const { inviteCode: _code, ...asPlayer } = aCampaignDetail({ myMembership: 'player' });
    const view = toCampaignView(asPlayer, '0b9e3a51-6a9b-4c55-9d2a-8f7f3e0c1a11', ORIGIN);

    expect(view.inviteUrl).toBeNull();
    expect(view.members.some((m) => m.canRemove)).toBe(false);
    expect(view.members.find((m) => m.isMe)?.displayName).toBe('Чемпіон Сили');
  });

  it('encodes the code into the link', () => {
    expect(inviteUrl(ORIGIN, 'a-b_c')).toBe(`${ORIGIN}/join/a-b_c`);
  });
});
