import type { MeResponse } from '@meridian/api-schemas';
import { knownPermissions, type Permission } from '@meridian/permissions';
import { useQuery } from '@tanstack/react-query';
import { getSession } from '../api/session.api';
import type { MessageId } from '../i18n';
import { toErrorMessageId } from '../lib/error-message';

/**
 * Query key of `GET /api/me`, the session (frontend-data §3). The query client invalidates it on
 * any 401; sign-out sets it to `null`.
 */
export const SESSION_QUERY_KEY = ['session'] as const;

/** The signed-in user, with only the permission names this app knows (ADR-019). */
export type SessionUser = Omit<MeResponse, 'permissions'> & { permissions: Permission[] };

function toSessionUser(me: MeResponse | null): SessionUser | null {
  return me && { ...me, permissions: knownPermissions(me.permissions) };
}

export interface Session {
  /** The first answer hasn't arrived yet: don't decide signed in or out. */
  isLoading: boolean;
  /** The signed-in user; `null` when signed out (or the session couldn't be read). */
  user: SessionUser | null;
  /** Set only when the session couldn't be read at all (no network, server down). */
  errorMessageId: MessageId | null;
  onRetry: () => void;
}

/** Who is signed in. Signed out is a normal answer (`user: null`), never an error. */
export function useSession(): Session {
  const query = useQuery({
    queryKey: SESSION_QUERY_KEY,
    queryFn: ({ signal }) => getSession(signal),
    select: toSessionUser,
  });
  return {
    isLoading: query.isPending,
    user: query.data ?? null,
    errorMessageId: query.data === undefined ? toErrorMessageId(query.error) : null,
    onRetry: () => void query.refetch(),
  };
}
