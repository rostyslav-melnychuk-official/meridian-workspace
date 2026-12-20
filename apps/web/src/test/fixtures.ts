import type { PingResponse } from '@meridian/api-schemas';

/** Typed builders for API responses: a schema change breaks the fixtures, not production. */
export function aPingResponse(overrides: Partial<PingResponse> = {}): PingResponse {
  return { message: 'pong', respondedAt: '2026-12-20T18:30:00.000Z', ...overrides };
}
