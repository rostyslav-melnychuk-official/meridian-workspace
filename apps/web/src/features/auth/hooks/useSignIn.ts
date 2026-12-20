import { useEffect, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router';
import { apiRoutes } from '../../../shared/api';
import { useSession } from '../../../shared/hooks/useSession';
import { safeReturnTo } from '../../../shared/lib/app-paths';
import { navigateToUrl } from '../../../shared/lib/browser';
import { signInErrorMessageId } from '../lib/sign-in-error';
import type { SignInScreenProps } from '../ui/SignInScreen';

/**
 * The sign-in screen: the gateway's `?error=` as a message, and the Google button, which leaves
 * the app for `/api/auth/google`. Someone already signed in goes straight on to `returnTo`.
 */
export function useSignIn(): SignInScreenProps {
  const [params] = useSearchParams();
  const returnTo = safeReturnTo(params.get('returnTo'));
  const { user } = useSession();
  const navigate = useNavigate();
  const [isRedirecting, setRedirecting] = useState(false);

  useEffect(() => {
    if (user) void navigate(returnTo, { replace: true });
  }, [user, returnTo, navigate]);

  // Coming back with the browser's Back button restores this page from the cache: re-enable it.
  useEffect(() => {
    const onPageShow = (event: PageTransitionEvent) => {
      if (event.persisted) setRedirecting(false);
    };
    window.addEventListener('pageshow', onPageShow);
    return () => {
      window.removeEventListener('pageshow', onPageShow);
    };
  }, []);

  return {
    errorMessageId: signInErrorMessageId(params.get('error')),
    isRedirecting,
    onSignIn: () => {
      setRedirecting(true);
      navigateToUrl(apiRoutes.signIn(returnTo));
    },
  };
}
