import { useLocation } from 'react-router';
import { useCan } from '../../../shared/hooks/useCan';
import { useSession } from '../../../shared/hooks/useSession';
import { appPaths } from '../../../shared/lib/app-paths';
import { contentLang } from '../../../shared/lib/content-lang';
import type { AccountMenuProps } from '../ui/AccountMenu';
import { useSignOut } from './useSignOut';

/** The page frame's account corner: "Sign in", or the signed-in user's menu. */
export function useAccountMenu(): AccountMenuProps {
  const { isLoading, user } = useSession();
  const location = useLocation();
  const { isSigningOut, onSignOut } = useSignOut();
  const canManagePermissions = useCan('identity.permission.manage');
  const here = location.pathname + location.search;
  return {
    isLoading,
    user: user && {
      displayName: user.displayName,
      nameLang: contentLang(user.displayName),
      avatarUrl: user.avatarUrl,
    },
    // On the sign-in screen itself, keep the return target it already has.
    signInHref: location.pathname === appPaths.signIn() ? here : appPaths.signIn(here),
    accountHref: appPaths.account,
    campaignsHref: appPaths.campaigns,
    usersHref: canManagePermissions ? appPaths.adminUsers : null,
    isSigningOut,
    onSignOut,
  };
}
