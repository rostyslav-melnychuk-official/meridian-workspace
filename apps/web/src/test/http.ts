import type { Problem } from '@meridian/api-schemas';
import { vi } from 'vitest';

/** A JSON response, as the gateway sends it. Bodies must satisfy the api-schemas. */
export function json(
  status: number,
  body: unknown,
  headers: Record<string, string> = {},
): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json', ...headers },
  });
}

/** A problem+json error response (backend-gateway-endpoint §4). */
export function problem(status: number, code: string, extras: Partial<Problem> = {}): Response {
  const body: Problem = {
    type: 'about:blank',
    title: code,
    status,
    code,
    correlationId: '4bf92f3577b34da6a3ce929d0e0e4736',
    ...extras,
  };
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/problem+json' },
  });
}

/**
 * Replaces `fetch` for one test; answers the queued responses in order. Anything that isn't a
 * `Response` is thrown, as a failed connection or an abort would be.
 */
export function stubFetch(...responses: unknown[]) {
  const fetchMock = vi.fn<typeof fetch>();
  for (const response of responses) {
    if (response instanceof Response) fetchMock.mockResolvedValueOnce(response);
    else fetchMock.mockRejectedValueOnce(response);
  }
  vi.stubGlobal('fetch', fetchMock);
  return fetchMock;
}
