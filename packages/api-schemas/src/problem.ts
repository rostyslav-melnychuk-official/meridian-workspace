import { z } from 'zod';

/**
 * Every error response from the gateway: RFC 9457 problem details (`application/problem+json`),
 * plus a stable `code` and the `correlationId` (the trace id) for error reports.
 */
export const ProblemSchema = z
  .object({
    type: z.string(),
    title: z.string(),
    status: z.number().int(),
    /** Stable, machine-readable, e.g. `SERVICE_UNAVAILABLE`. */
    code: z.string(),
    detail: z.string().optional(),
    correlationId: z.string().optional(),
    /** Field problems when `code` is `VALIDATION_FAILED`. */
    errors: z.array(z.object({ path: z.string(), message: z.string() })).optional(),
  })
  .meta({ id: 'Problem' });

export type Problem = z.infer<typeof ProblemSchema>;
