import { toast } from '@meridian/ui';
import { useMutation } from '@tanstack/react-query';
import { useIntl } from 'react-intl';
import { navigateToUrl } from '../../../shared/lib/browser';
import { appPaths } from '../../../shared/lib/app-paths';
import { toErrorMessageId } from '../../../shared/lib/error-message';
import { signOut } from '../api/auth.api';

/**
 * Sign-out (frontend-data §3): end the session on the server, then load the start page afresh.
 * The full page load forgets everything the previous user's tabs held in memory (query cache,
 * form state), and leaves no window in which a screen behind `<RequireSession>` sees "signed out"
 * before the route changes and sends the visitor to the sign-in screen instead.
 */
export function useSignOut() {
  const intl = useIntl();
  const mutation = useMutation({
    mutationFn: signOut,
    onSuccess: () => {
      navigateToUrl(appPaths.home);
    },
    onError: (error) => {
      toast.error(intl.formatMessage({ id: toErrorMessageId(error) ?? 'error.INTERNAL' }));
    },
  });
  return {
    // Still busy after success: the page is being replaced.
    isSigningOut: mutation.isPending || mutation.isSuccess,
    onSignOut: () => {
      mutation.mutate();
    },
  };
}
