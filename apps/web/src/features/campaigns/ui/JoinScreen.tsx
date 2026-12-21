import { Banner, Button, Panel, Skeleton } from '@meridian/ui';
import { FormattedMessage } from 'react-intl';
import { Link } from 'react-router';
import type { MessageId } from '../../../shared/i18n';

export interface InviteView {
  campaignName: string;
  campaignNameLang: string | undefined;
  gmName: string;
  gmNameLang: string | undefined;
  alreadyMember: boolean;
  campaignHref: string;
}

export interface JoinScreenProps {
  isLoading: boolean;
  /** No campaign has this code (unknown, mistyped or regenerated). */
  isInvalid: boolean;
  errorMessageId: MessageId | null;
  invite: InviteView | null;
  campaignsHref: string;
  onRetry: () => void;
  onJoin: () => void;
  isJoining: boolean;
}

/** `/join/:code`: the campaign an invite link leads to, and "Join campaign". */
export function JoinScreen({
  isLoading,
  isInvalid,
  errorMessageId,
  invite,
  campaignsHref,
  onRetry,
  onJoin,
  isJoining,
}: JoinScreenProps) {
  return (
    <div className="flex flex-col gap-6">
      <Banner as="h1" size="lg" tilt="right" className="self-start">
        <FormattedMessage id="campaigns.join.title" />
      </Banner>
      {isLoading ? (
        <Panel tone="paper-aged" aria-busy="true" className="space-y-3">
          <Skeleton tone="paper" className="h-10 w-2/3" />
          <Skeleton tone="paper" className="h-6 w-1/2" />
          <span className="sr-only">
            <FormattedMessage id="common.loading" />
          </span>
        </Panel>
      ) : isInvalid ? (
        <Panel edge="torn" className="space-y-4">
          <p role="alert">
            <FormattedMessage id="campaigns.join.invalid" />
          </p>
          <Button asChild variant="paper">
            <Link to={campaignsHref}>
              <FormattedMessage id="campaigns.join.toCampaigns" />
            </Link>
          </Button>
        </Panel>
      ) : !invite ? (
        <Panel edge="torn" className="space-y-4">
          <p role="alert">
            <FormattedMessage id={errorMessageId ?? 'error.INTERNAL'} />
          </p>
          <Button variant="paper" onClick={onRetry}>
            <FormattedMessage id="common.retry" />
          </Button>
        </Panel>
      ) : (
        <Panel className="space-y-4">
          <p className="text-ink-muted">
            <FormattedMessage id="campaigns.join.invited" />
          </p>
          <h2
            lang={invite.campaignNameLang}
            className="font-display text-4xl leading-none font-black text-hero-red-ink uppercase italic wrap-anywhere"
          >
            {invite.campaignName}
          </h2>
          <p className="text-lg">
            <FormattedMessage
              id="campaigns.join.gm"
              values={{
                name: (
                  <span lang={invite.gmNameLang} className="font-medium wrap-anywhere">
                    {invite.gmName}
                  </span>
                ),
              }}
            />
          </p>
          {errorMessageId && (
            <p role="alert" className="font-medium text-hero-red-ink">
              <FormattedMessage id={errorMessageId} />
            </p>
          )}
          {invite.alreadyMember ? (
            <>
              <p>
                <FormattedMessage id="campaigns.join.alreadyMember" />
              </p>
              <Button asChild variant="primary" size="lg" className="w-full sm:w-auto">
                <Link to={invite.campaignHref}>
                  <FormattedMessage id="campaigns.join.open" />
                </Link>
              </Button>
            </>
          ) : (
            <Button
              variant="primary"
              size="lg"
              className="w-full sm:w-auto"
              loading={isJoining}
              onClick={onJoin}
            >
              <FormattedMessage id="campaigns.join.submit" />
            </Button>
          )}
        </Panel>
      )}
    </div>
  );
}
