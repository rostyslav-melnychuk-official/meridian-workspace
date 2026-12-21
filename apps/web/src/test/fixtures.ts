import type { MeResponse, PingResponse, UserSummary } from '@meridian/api-schemas';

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
