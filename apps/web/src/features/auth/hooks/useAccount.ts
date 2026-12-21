import { PERMISSIONS } from '@meridian/permissions';
import { useSession } from '../../../shared/hooks/useSession';
import { contentLang } from '../../../shared/lib/content-lang';
import type { AccountDetailsProps } from '../ui/AccountDetails';

/** The Account page: the signed-in user's details, as Google gave them, and what they can do. */
export function useAccount(): AccountDetailsProps {
  const { isLoading, user } = useSession();
  return {
    isLoading,
    account: user && {
      displayName: user.displayName,
      nameLang: contentLang(user.displayName),
      email: user.email,
      avatarUrl: user.avatarUrl,
      // The catalogue's descriptions, shown as written (ADR-019).
      permissions: user.permissions.map((p) => PERMISSIONS[p].description),
    },
  };
}
