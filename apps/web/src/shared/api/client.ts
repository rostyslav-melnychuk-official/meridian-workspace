import { ProblemSchema } from '@meridian/api-schemas';
import type { ZodType } from 'zod';
import { ApiError } from './api-error';

export interface ApiRequestOptions<T> {
  method?: 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE';
  /** Sent as JSON. */
  body?: unknown;
  /** Response schema from @meridian/api-schemas. Leave out for responses without a body. */
  schema?: ZodType<T>;
  signal?: AbortSignal | undefined;
}

/**
 * The only way the app calls the gateway (frontend-data §1): same origin with the session cookie,
 * JSON in and out, the response parsed with its api-schema. Anything else becomes an `ApiError`.
 */
export async function apiRequest<T = void>(
  path: string,
  { method = 'GET', body, schema, signal }: ApiRequestOptions<T> = {},
): Promise<T> {
  const headers: Record<string, string> = { Accept: 'application/json' };
  if (body !== undefined) headers['Content-Type'] = 'application/json';

  let res: Response;
  try {
    res = await fetch(path, {
      method,
      headers,
      credentials: 'same-origin',
      body: body === undefined ? null : JSON.stringify(body),
      signal: signal ?? null,
    });
  } catch (cause) {
    // Aborted by the caller (TanStack Query cancelling a query): not an error to report.
    if (signal?.aborted) throw cause;
    throw new ApiError(0, 'NETWORK_ERROR', {
      message: 'The request did not reach the server.',
      cause,
    });
  }

  if (!res.ok) throw await toApiError(res);
  if (!schema || res.status === 204) return undefined as T;

  const data: unknown = await res.json().catch(() => undefined);
  const parsed = schema.safeParse(data);
  if (!parsed.success) {
    // A response that breaks its contract is a bug in the gateway or the schema.
    console.error(`Invalid response from ${method} ${path}`, parsed.error.issues);
    throw new ApiError(res.status, 'INVALID_RESPONSE', {
      correlationId: res.headers.get('X-Request-Id') ?? undefined,
      cause: parsed.error,
    });
  }
  return parsed.data;
}

async function toApiError(res: Response): Promise<ApiError> {
  const headerId = res.headers.get('X-Request-Id') ?? undefined;
  const problem = ProblemSchema.safeParse(await res.json().catch(() => undefined));
  if (problem.success) {
    const { code, title, correlationId, errors } = problem.data;
    return new ApiError(res.status, code, {
      message: title,
      correlationId: correlationId ?? headerId,
      fieldErrors: errors,
    });
  }
  // Not from the gateway (edge or the tunnel answering while the gateway is down).
  const code =
    res.status === 502 || res.status === 503 || res.status === 504
      ? 'SERVICE_UNAVAILABLE'
      : 'INTERNAL';
  return new ApiError(res.status, code, { correlationId: headerId });
}
