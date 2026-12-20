import { PingResponseSchema } from '@meridian/api-schemas';
import { apiRequest, apiRoutes } from '../../../shared/api';

/** `GET /api/ping`: edge → gateway → identity → Postgres. */
export const getPing = (signal?: AbortSignal) =>
  apiRequest(apiRoutes.ping(), { schema: PingResponseSchema, signal });
