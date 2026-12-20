import { z } from 'zod';

/** `GET /api/ping`: the walking-skeleton check through edge → gateway → identity → Postgres. */
export const PingResponseSchema = z
  .object({
    /** Read by identity from its own database. */
    message: z.string(),
    /** When identity answered, ISO-8601 in UTC. */
    respondedAt: z.iso.datetime(),
  })
  .meta({ id: 'PingResponse' });

export type PingResponse = z.infer<typeof PingResponseSchema>;
