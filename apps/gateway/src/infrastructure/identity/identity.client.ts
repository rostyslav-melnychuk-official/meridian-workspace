import type { PingResponse } from '@meridian/api-schemas';

/**
 * The gateway's view of identity, in REST contract types. Controllers depend on this; the gRPC
 * adapter implements it, and entry-point tests replace it with a fake.
 */
export abstract class IdentityClient {
  abstract ping(): Promise<PingResponse>;
}
