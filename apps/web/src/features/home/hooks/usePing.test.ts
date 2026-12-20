import { waitFor } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { aPingResponse } from '../../../test/fixtures';
import { json, problem, stubFetch } from '../../../test/http';
import { renderHookWithClient } from '../../../test/render';
import { usePing } from './usePing';

describe('usePing', () => {
  it('maps the answer to view values', async () => {
    stubFetch(json(200, aPingResponse({ respondedAt: '2026-12-20T18:30:05.000Z' })));

    const { result } = renderHookWithClient(() => usePing());

    expect(result.current.isLoading).toBe(true);
    await waitFor(() => {
      expect(result.current.isLoading).toBe(false);
    });
    expect(result.current.signal).toEqual({
      message: 'pong',
      respondedAt: new Date('2026-12-20T18:30:05.000Z'),
    });
    expect(result.current.errorMessageId).toBeNull();
  });

  it('maps a failure to its message and reference, and retries', async () => {
    const fetchMock = stubFetch(
      problem(503, 'SERVICE_UNAVAILABLE', { correlationId: 'trace1' }),
      json(200, aPingResponse()),
    );

    const { result } = renderHookWithClient(() => usePing());

    await waitFor(() => {
      expect(result.current.errorMessageId).toBe('error.SERVICE_UNAVAILABLE');
    });
    expect(result.current.correlationId).toBe('trace1');

    result.current.onRetry();
    await waitFor(() => {
      expect(result.current.signal?.message).toBe('pong');
    });
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });
});
