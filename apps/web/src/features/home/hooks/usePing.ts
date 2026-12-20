import { useQuery } from '@tanstack/react-query';
import { toCorrelationId, toErrorMessageId } from '../../../shared/lib/error-message';
import { getPing } from '../api/ping.api';
import type { SignalCheckProps } from '../ui/SignalCheck';
import { homeKeys } from './query-keys';

/** The walking-skeleton check, as view values for `SignalCheck`. */
export function usePing(): SignalCheckProps {
  const query = useQuery({
    queryKey: homeKeys.ping(),
    queryFn: ({ signal }) => getPing(signal),
  });
  return {
    isLoading: query.isPending,
    isRefreshing: query.isFetching && !query.isPending,
    errorMessageId: toErrorMessageId(query.error),
    correlationId: toCorrelationId(query.error),
    signal: query.data && {
      message: query.data.message,
      respondedAt: new Date(query.data.respondedAt),
    },
    onRetry: () => void query.refetch(),
  };
}
