import { useSignIn } from '../hooks/useSignIn';
import { SignInScreen } from '../ui/SignInScreen';

export function SignInContainer() {
  return <SignInScreen {...useSignIn()} />;
}
