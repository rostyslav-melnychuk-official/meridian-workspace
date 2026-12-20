import { PingResponseSchema } from '@meridian/api-schemas';
import { describe, expect, it, vi } from 'vitest';
import { aPingResponse } from '../../test/fixtures';
import { json, problem, stubFetch } from '../../test/http';
import { ApiError } from './api-error';
import { apiRequest } from './client';

describe('apiRequest', () => {
  it('returns the response parsed with its schema', async () => {
    stubFetch(json(200, aPingResponse()));

    await expect(apiRequest('/api/ping', { schema: PingResponseSchema })).resolves.toEqual(
      aPingResponse(),
    );
  });

  it('calls the same origin with the session cookie and sends the body as JSON', async () => {
    const fetchMock = stubFetch(new Response(null, { status: 204 }));

    await apiRequest('/api/things', { method: 'POST', body: { name: 'Чемпіон' } });

    expect(fetchMock).toHaveBeenCalledWith('/api/things', {
      method: 'POST',
      credentials: 'same-origin',
      headers: { Accept: 'application/json', 'Content-Type': 'application/json' },
      body: '{"name":"Чемпіон"}',
      signal: null,
    });
  });

  it('turns a problem+json response into an ApiError with its code and correlation id', async () => {
    stubFetch(problem(404, 'SHEET_NOT_FOUND', { correlationId: 'abc123' }));

    const error = await apiRequest('/api/sheets/1').catch((e: unknown) => e);

    expect(error).toBeInstanceOf(ApiError);
    expect(error).toMatchObject({ status: 404, code: 'SHEET_NOT_FOUND', correlationId: 'abc123' });
  });

  it('keeps the field problems of VALIDATION_FAILED', async () => {
    stubFetch(
      problem(400, 'VALIDATION_FAILED', {
        errors: [{ path: 'name', message: 'validation.required' }],
      }),
    );

    await expect(apiRequest('/api/things', { method: 'POST', body: {} })).rejects.toMatchObject({
      code: 'VALIDATION_FAILED',
      fieldErrors: [{ path: 'name', message: 'validation.required' }],
    });
  });

  it('reads a 503 without a problem body as SERVICE_UNAVAILABLE', async () => {
    stubFetch(new Response('Bad gateway', { status: 502, headers: { 'X-Request-Id': 'trace1' } }));

    await expect(apiRequest('/api/ping')).rejects.toMatchObject({
      status: 502,
      code: 'SERVICE_UNAVAILABLE',
      correlationId: 'trace1',
      isTransient: true,
    });
  });

  it('reads a failed connection as NETWORK_ERROR', async () => {
    stubFetch(new TypeError('Failed to fetch'));

    await expect(apiRequest('/api/ping')).rejects.toMatchObject({
      status: 0,
      code: 'NETWORK_ERROR',
    });
  });

  it('rethrows an abort by the caller as it is', async () => {
    const controller = new AbortController();
    controller.abort();
    const abort = new DOMException('Aborted', 'AbortError');
    stubFetch(abort);

    await expect(apiRequest('/api/ping', { signal: controller.signal })).rejects.toBe(abort);
  });

  it('refuses a response that breaks its schema as INVALID_RESPONSE', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => undefined);
    stubFetch(json(200, { message: 42 }));

    await expect(apiRequest('/api/ping', { schema: PingResponseSchema })).rejects.toMatchObject({
      code: 'INVALID_RESPONSE',
    });
    expect(console.error).toHaveBeenCalled();
  });
});
