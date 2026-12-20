import { useSession } from '../../../shared/hooks/useSession';
import { contentLang } from '../../../shared/lib/content-lang';
import type { AccountDetailsProps } from '../ui/AccountDetails';

/** The Account page: the signed-in user's details, as Google gave them. */
export function useAccount(): AccountDetailsProps {
  const { isLoading, user } = useSession();
  return {
    isLoading,
    account: user && {
      displayName: user.displayName,
      nameLang: contentLang(user.displayName),
      email: user.email,
      avatarUrl: user.avatarUrl,
    },
  };
}
