import { describe, expect, it } from 'vitest';
import { PingGrpcMapper } from './ping.grpc-mapper.js';

describe('PingGrpcMapper', () => {
  it('maps a pong to the proto response', () => {
    const respondedAt = new Date('2026-12-20T10:00:00.000Z');

    expect(PingGrpcMapper.toProto({ message: 'pong', respondedAt })).toEqual({
      message: 'pong',
      respondedAt,
    });
  });
});
