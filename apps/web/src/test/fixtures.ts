import type {
  CampaignDetail,
  CampaignSummary,
  InvitePreview,
  MeResponse,
  PingResponse,
  UserSummary,
} from '@meridian/api-schemas';

/** Typed builders for API responses: a schema change breaks the fixtures, not production. */
export function aPingResponse(overrides: Partial<PingResponse> = {}): PingResponse {
  return { message: 'pong', respondedAt: '2026-12-20T18:30:00.000Z', ...overrides };
}

/** A signed-in player. Player names may be Ukrainian and are shown as written. */
export function aMeResponse(overrides: Partial<MeResponse> = {}): MeResponse {
  return {
    id: '0b9e3a51-6a9b-4c55-9d2a-8f7f3e0c1a11',
    displayName: 'Чемпіон Сили',
    email: 'champion@example.com',
    permissions: [],
    ...overrides,
  };
}

/** A user on the Users screen. */
export function aUserSummary(overrides: Partial<UserSummary> = {}): UserSummary {
  return {
    id: '5d1c2f9e-3b7a-4e0d-8a61-2c9b7f4e1d22',
    displayName: 'Тактик',
    email: 'tactician@example.com',
    permissions: [],
    lastSignedInAt: '2026-12-20T18:00:00.000Z',
    ...overrides,
  };
}

export const GM_ID = '1f6c3b2a-9d4e-4a7b-8c1d-0e2f3a4b5c01';
export const CAMPAIGN_ID = '2a7d4c3b-0e5f-4b8c-9d2e-1f3a4b5c6d02';

/** A campaign in the caller's list. Campaign names are shown as written. */
export function aCampaignSummary(overrides: Partial<CampaignSummary> = {}): CampaignSummary {
  return {
    id: CAMPAIGN_ID,
    name: 'Нові герої',
    myMembership: 'player',
    memberCount: 3,
    ...overrides,
  };
}

/** A campaign as its GM sees it: GM first, then the players, and the invite code. */
export function aCampaignDetail(overrides: Partial<CampaignDetail> = {}): CampaignDetail {
  return {
    id: CAMPAIGN_ID,
    name: 'Нові герої',
    myMembership: 'gm',
    members: [
      {
        userId: GM_ID,
        displayName: 'Ростислав',
        membership: 'gm',
        joinedAt: '2026-12-21T10:00:00.000Z',
      },
      {
        userId: '0b9e3a51-6a9b-4c55-9d2a-8f7f3e0c1a11',
        displayName: 'Чемпіон Сили',
        membership: 'player',
        joinedAt: '2026-12-21T11:00:00.000Z',
      },
      {
        userId: '7a3e9c10-2d4b-4f6a-9b8c-1e2f3a4b5c6d',
        displayName: 'Rookie',
        membership: 'player',
        joinedAt: '2026-12-21T12:00:00.000Z',
      },
    ],
    inviteCode: 'Ab3_dE-fGh1jK2lM3nO4pQ',
    createdAt: '2026-12-21T10:00:00.000Z',
    ...overrides,
  };
}

/** What an invite link leads to. */
export function anInvitePreview(overrides: Partial<InvitePreview> = {}): InvitePreview {
  return {
    campaignId: CAMPAIGN_ID,
    campaignName: 'Нові герої',
    gmDisplayName: 'Ростислав',
    alreadyMember: false,
    ...overrides,
  };
}
