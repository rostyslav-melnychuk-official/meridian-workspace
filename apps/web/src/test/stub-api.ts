import { vi } from 'vitest';

type Answer = Response | (() => Response);

/**
 * Stubs `fetch` by `METHOD path` (e.g. `GET /api/campaigns`), so the order of a hook's requests
 * doesn't matter. Each call builds a fresh Response. Returns the mock and the requests made.
 */
export function stubApi(answers: Record<string, Answer>) {
  const requests: { method: string; url: string; body: unknown }[] = [];
  const fetchMock = vi.fn<typeof fetch>((input, init) => {
    const url = typeof input === 'string' ? input : input instanceof URL ? input.href : input.url;
    const method = init?.method ?? 'GET';
    const body: unknown = typeof init?.body === 'string' ? JSON.parse(init.body) : undefined;
    requests.push({ method, url, body });
    const answer = answers[`${method} ${url}`];
    if (!answer) return Promise.reject(new Error(`unexpected ${method} ${url}`));
    return Promise.resolve(typeof answer === 'function' ? answer() : answer.clone());
  });
  vi.stubGlobal('fetch', fetchMock);
  return { fetchMock, requests };
}
