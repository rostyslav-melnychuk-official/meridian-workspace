import { MutationCache, QueryCache, QueryClient } from '@tanstack/react-query';
import { isApiError } from '../shared/api/api-error';

/** Query key of `GET /api/me`, the session (frontend-data §3). */
export const SESSION_QUERY_KEY = ['session'] as const;

const MAX_RETRIES = 2;

/** Retry only what may succeed unchanged: no network or a busy server. Never a 4xx. */
export function shouldRetry(failureCount: number, error: unknown): boolean {
  return failureCount < MAX_RETRIES && isApiError(error) && error.isTransient;
}

/** The app's server-state cache with Meridian's defaults (frontend-data §2). */
export function createQueryClient(): QueryClient {
  const queryClient: QueryClient = new QueryClient({
    // A 401 anywhere means the session ended: refetch it, and the route guards send the user to
    // the login screen.
    queryCache: new QueryCache({
      onError: (error) => {
        onUnauthenticated(error);
      },
    }),
    mutationCache: new MutationCache({
      onError: (error) => {
        onUnauthenticated(error);
      },
    }),
    defaultOptions: {
      queries: {
        staleTime: 30_000,
        retry: shouldRetry,
        // Players come back to the tab at the table.
        refetchOnWindowFocus: true,
      },
      mutations: { retry: false },
    },
  });

  function onUnauthenticated(error: unknown) {
    if (isApiError(error) && error.status === 401) {
      void queryClient.invalidateQueries({ queryKey: SESSION_QUERY_KEY });
    }
  }

  return queryClient;
}
