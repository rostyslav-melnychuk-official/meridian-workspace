import { useQuery } from '@tanstack/react-query';
import { waitFor } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { createQueryClient } from '../../app/query-client';
import { aMeResponse } from '../../test/fixtures';
import { json, problem, stubFetch } from '../../test/http';
import { renderHookWithClient } from '../../test/render';
import { ApiError } from '../api/api-error';
import { useSession } from './useSession';

describe('useSession', () => {
  it('returns the signed-in user', async () => {
    const me = aMeResponse();
    const fetchMock = stubFetch(json(200, me));

    const { result } = renderHookWithClient(() => useSession());

    expect(result.current.isLoading).toBe(true);
    await waitFor(() => {
      expect(result.current.isLoading).toBe(false);
    });
    expect(result.current.user).toEqual(me);
    expect(result.current.errorMessageId).toBeNull();
    expect(fetchMock).toHaveBeenCalledWith('/api/me', expect.anything());
  });

  it('treats 401 as signed out, not as an error', async () => {
    stubFetch(problem(401, 'NOT_AUTHENTICATED'));

    const { result } = renderHookWithClient(() => useSession());

    await waitFor(() => {
      expect(result.current.isLoading).toBe(false);
    });
    expect(result.current.user).toBeNull();
    expect(result.current.errorMessageId).toBeNull();
  });

  it('reports a session it could not read', async () => {
    stubFetch(problem(503, 'SERVICE_UNAVAILABLE'), json(200, aMeResponse()));

    const { result } = renderHookWithClient(() => useSession());

    await waitFor(() => {
      expect(result.current.errorMessageId).toBe('error.SERVICE_UNAVAILABLE');
    });
    expect(result.current.user).toBeNull();

    result.current.onRetry();
    await waitFor(() => {
      expect(result.current.user).not.toBeNull();
    });
  });

  it('a 401 elsewhere invalidates the session', async () => {
    stubFetch(json(200, aMeResponse()), problem(401, 'NOT_AUTHENTICATED'));
    const queryClient = createQueryClient();
    queryClient.setDefaultOptions({ queries: { retry: false } });

    const { result } = renderHookWithClient(
      () => ({
        session: useSession(),
        other: useQuery({
          queryKey: ['sheets'],
          queryFn: () => Promise.reject(new ApiError(401, 'NOT_AUTHENTICATED')),
          enabled: false,
        }),
      }),
      { queryClient },
    );
    await waitFor(() => {
      expect(result.current.session.user).not.toBeNull();
    });

    // Another request finds the session ended: the session is read again and is now signed out.
    void result.current.other.refetch();

    await waitFor(() => {
      expect(result.current.session.user).toBeNull();
    });
    expect(result.current.session.errorMessageId).toBeNull();
  });

  it('keeps only the permission names this app knows', async () => {
    stubFetch(
      json(200, aMeResponse({ permissions: ['retired.old.thing', 'activity.history.read'] })),
    );

    const { result } = renderHookWithClient(() => useSession());

    await waitFor(() => {
      expect(result.current.user?.permissions).toEqual(['activity.history.read']);
    });
  });
});
