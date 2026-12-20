import { Banner, Button, Doodle, Panel } from '@meridian/ui';
import { FormattedMessage } from 'react-intl';
import type { MessageId } from '../../../shared/i18n';

export interface SignInScreenProps {
  /** Why the last sign-in failed, from the gateway's `?error=`. */
  errorMessageId: MessageId | null;
  /** The page is on its way to Google. */
  isRedirecting: boolean;
  onSignIn: () => void;
}

/** The sign-in screen: one way in, with Google. */
export function SignInScreen({ errorMessageId, isRedirecting, onSignIn }: SignInScreenProps) {
  return (
    <div className="mx-auto flex w-full max-w-md flex-col gap-6">
      <Banner as="h1" size="lg" tilt="left" className="self-start">
        <FormattedMessage id="auth.signIn.title" />
      </Banner>
      <Panel edge="torn">
        <Doodle shape="bolt" className="absolute top-6 right-4 size-8 text-hero-red" />
        <div className="space-y-5 pr-10">
          {errorMessageId && (
            <p role="alert" className="font-medium text-hero-red-ink">
              <FormattedMessage id={errorMessageId} />
            </p>
          )}
          <p>
            <FormattedMessage id="auth.signIn.intro" />
          </p>
        </div>
        <Button className="mt-6 w-full" loading={isRedirecting} onClick={onSignIn}>
          <FormattedMessage id="auth.signIn.google" />
        </Button>
      </Panel>
    </div>
  );
}
