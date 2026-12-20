import { SignInContainer } from './containers/SignInContainer';

/** `/sign-in?returnTo=&error=`: where the gateway and `<RequireSession>` send signed-out visitors. */
export function SignInPage() {
  return <SignInContainer />;
}

export { SignInPage as Component };
