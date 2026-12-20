import { describe, expect, it, vi } from 'vitest';
import { ApiError } from '../shared/api/api-error';
import { createQueryClient, SESSION_QUERY_KEY, shouldRetry } from './query-client';

describe('shouldRetry', () => {
  it('retries network failures and a busy server at most twice', () => {
    expect(shouldRetry(0, new ApiError(0, 'NETWORK_ERROR'))).toBe(true);
    expect(shouldRetry(1, new ApiError(503, 'SERVICE_UNAVAILABLE'))).toBe(true);
    expect(shouldRetry(2, new ApiError(503, 'SERVICE_UNAVAILABLE'))).toBe(false);
  });

  it('never retries a 4xx or an unknown error', () => {
    expect(shouldRetry(0, new ApiError(404, 'NOT_FOUND'))).toBe(false);
    expect(shouldRetry(0, new Error('boom'))).toBe(false);
  });
});

describe('createQueryClient', () => {
  it('refetches the session when any query answers 401', async () => {
    const queryClient = createQueryClient();
    const invalidate = vi.spyOn(queryClient, 'invalidateQueries');

    await queryClient
      .query({
        queryKey: ['anything'],
        queryFn: () => Promise.reject(new ApiError(401, 'UNAUTHENTICATED')),
        retry: false,
      })
      .catch(() => undefined);

    expect(invalidate).toHaveBeenCalledWith({ queryKey: SESSION_QUERY_KEY });
  });
});
