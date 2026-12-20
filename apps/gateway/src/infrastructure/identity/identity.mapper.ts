import type { PingResponse } from '@meridian/api-schemas';
import type { PingResponse as PingResponseProto } from '@meridian/contracts/identity/v1/identity_service';

/** proto ↔ REST contract. Proto types never reach controllers. */
export const IdentityMapper = {
  toPingResponse(res: PingResponseProto): PingResponse {
    if (!res.respondedAt) throw new Error('identity Ping response has no responded_at');
    return { message: res.message, respondedAt: res.respondedAt.toISOString() };
  },
};
