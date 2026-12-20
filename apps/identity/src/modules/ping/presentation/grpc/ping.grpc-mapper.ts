import type { PingResponse } from '@meridian/contracts/identity/v1/identity_service';
import type { Pong } from '../../domain/pong.js';

export const PingGrpcMapper = {
  toProto(pong: Pong): PingResponse {
    return { message: pong.message, respondedAt: pong.respondedAt };
  },
};
