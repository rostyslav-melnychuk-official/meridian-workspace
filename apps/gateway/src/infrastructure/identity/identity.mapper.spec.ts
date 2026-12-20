import { describe, expect, it } from 'vitest';
import { IdentityMapper } from './identity.mapper.js';

describe('IdentityMapper.toPingResponse', () => {
  it('maps the proto response to the REST contract with an ISO time', () => {
    expect(
      IdentityMapper.toPingResponse({
        message: 'pong',
        respondedAt: new Date('2026-12-20T10:00:00.000Z'),
      }),
    ).toEqual({ message: 'pong', respondedAt: '2026-12-20T10:00:00.000Z' });
  });

  it('rejects a response without a time', () => {
    expect(() =>
      IdentityMapper.toPingResponse({ message: 'pong', respondedAt: undefined }),
    ).toThrow(/responded_at/);
  });
});
