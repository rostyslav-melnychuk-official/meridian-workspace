import type { UserListResponse } from '@meridian/api-schemas';
import { toast } from '@meridian/ui';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useIntl } from 'react-intl';
import { SESSION_QUERY_KEY, useSession } from '../../../shared/hooks/useSession';
import { toErrorMessageId } from '../../../shared/lib/error-message';
import { grantPermission, listUsers, revokePermission } from '../api/users.api';
import { applyChange, toUserRow, type PermissionChange } from '../lib/users';
import type { UsersScreenProps } from '../ui/UsersScreen';
import { adminKeys } from './query-keys';

/**
 * The Users screen (access-control spec): every user with a checkbox per grantable permission.
 * A tick shows at once (optimistic) and rolls back with a toast if the server refuses.
 */
export function useUsersScreen(): UsersScreenProps {
  const intl = useIntl();
  const queryClient = useQueryClient();
  const { user: me } = useSession();
  const query = useQuery({
    queryKey: adminKeys.users(),
    queryFn: ({ signal }) => listUsers(signal),
  });

  const mutation = useMutation({
    mutationFn: ({ userId, permission, granted }: PermissionChange) =>
      granted ? grantPermission(userId, permission) : revokePermission(userId, permission),
    onMutate: async (change) => {
      await queryClient.cancelQueries({ queryKey: adminKeys.users() });
      const previous = queryClient.getQueryData<UserListResponse>(adminKeys.users());
      queryClient.setQueryData(adminKeys.users(), applyChange(previous, change));
      return { previous };
    },
    onError: (error, _change, context) => {
      if (context?.previous) queryClient.setQueryData(adminKeys.users(), context.previous);
      toast.error(intl.formatMessage({ id: toErrorMessageId(error) ?? 'error.INTERNAL' }));
    },
    onSettled: async (_data, _error, change) => {
      // Your own permissions changed: the account menu and screens follow.
      if (change.userId === me?.id) {
        await queryClient.invalidateQueries({ queryKey: SESSION_QUERY_KEY });
      }
      await queryClient.invalidateQueries({ queryKey: adminKeys.users() });
    },
  });

  return {
    isLoading: query.isPending,
    errorMessageId: query.data ? null : toErrorMessageId(query.error),
    users: query.data?.users.map(toUserRow) ?? [],
    onRetry: () => void query.refetch(),
    onToggle: (change) => {
      mutation.mutate(change);
    },
  };
}
