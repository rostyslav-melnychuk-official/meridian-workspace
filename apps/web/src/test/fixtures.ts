import type {
  CampaignDetail,
  CampaignSummary,
  InvitePreview,
  MeResponse,
  PingResponse,
  SheetDetail,
  SheetSummary,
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

export const PLAYER_ID = '0b9e3a51-6a9b-4c55-9d2a-8f7f3e0c1a11';
export const SHEET_ID = '4c9f6e5d-2a7b-4d0e-9f4a-3b5c6d7e8f04';

/** A sheet in a campaign's list, as the GM sees it, assigned to the player above. */
export function aSheetSummary(overrides: Partial<SheetSummary> = {}): SheetSummary {
  return {
    id: SHEET_ID,
    heroName: 'Чемпіон',
    status: 'active',
    brawler: 1,
    stuntman: 4,
    tactician: 2,
    symbol: -1,
    powerReserve: 2,
    assignee: { userId: PLAYER_ID, displayName: 'Чемпіон Сили', isMember: true },
    myAccess: 'manage',
    ...overrides,
  };
}

/** A filled-in sheet as its assigned player sees it. Player text is real Ukrainian. */
export function aSheetDetail(overrides: Partial<SheetDetail> = {}): SheetDetail {
  return {
    id: SHEET_ID,
    campaignId: CAMPAIGN_ID,
    status: 'active',
    version: 3,
    assignee: { userId: PLAYER_ID, displayName: 'Чемпіон Сили', isMember: true },
    content: {
      heroName: 'Чемпіон',
      realName: 'Рен Оказакі',
      brawler: 3,
      stuntman: 1,
      tactician: -1,
      symbol: 2,
      powerReserve: 2,
      origin: 'Вижив після аварії на Меридіані.\nТепер чує, як гуде місто.',
      abilities: 'Надлюдська сила; ударна хвиля.',
      limitations: 'Не контролює силу, коли злиться.',
      signatureMoves: ['Удар грому', 'Leap of faith'],
      alliesAndEnemies: ['Тактик (друг)', 'Доктор Тиша (ворог)'],
    },
    myAccess: 'edit',
    createdAt: '2026-12-21T12:00:00.000Z',
    updatedAt: '2026-12-21T13:00:00.000Z',
    ...overrides,
  };
}
