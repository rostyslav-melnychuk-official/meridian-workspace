import { Badge, Banner, Button, Doodle, Panel, Skeleton } from '@meridian/ui';
import { FormattedMessage } from 'react-intl';
import { Link } from 'react-router';
import type { MessageId } from '../../../shared/i18n';
import type { CampaignCardView } from '../lib/campaigns';
import { CampaignNameDialog, type CampaignNameFormProps } from './CampaignNameDialog';

export interface CampaignsScreenProps {
  isLoading: boolean;
  errorMessageId: MessageId | null;
  campaigns: CampaignCardView[];
  onRetry: () => void;
  /** Holds `game.campaign.create`: shows "New campaign". */
  canCreate: boolean;
  create: CampaignNameFormProps;
}

/** `/campaigns`: the campaigns you play in or run, as cards; "New campaign" for GMs. */
export function CampaignsScreen({
  isLoading,
  errorMessageId,
  campaigns,
  onRetry,
  canCreate,
  create,
}: CampaignsScreenProps) {
  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <Banner as="h1" size="lg" tilt="right">
          <FormattedMessage id="campaigns.list.title" />
        </Banner>
        {canCreate && (
          <Button
            variant="primary"
            onClick={() => {
              create.onOpenChange(true);
            }}
          >
            <FormattedMessage id="campaigns.new.action" />
          </Button>
        )}
      </div>
      <p className="max-w-prose">
        <FormattedMessage id="campaigns.list.intro" />
      </p>
      {isLoading ? (
        <Panel tone="paper-aged" aria-busy="true" className="space-y-3">
          <Skeleton tone="paper" className="h-10 w-full" />
          <Skeleton tone="paper" className="h-10 w-full" />
          <span className="sr-only">
            <FormattedMessage id="common.loading" />
          </span>
        </Panel>
      ) : errorMessageId ? (
        <Panel edge="torn" className="space-y-4">
          <p role="alert">
            <FormattedMessage id={errorMessageId} />
          </p>
          <Button variant="paper" onClick={onRetry}>
            <FormattedMessage id="common.retry" />
          </Button>
        </Panel>
      ) : campaigns.length === 0 ? (
        <Panel tone="paper-aged" className="space-y-2">
          <p className="text-lg font-medium">
            <FormattedMessage id="campaigns.list.empty" />
          </p>
          <p>
            <FormattedMessage id="campaigns.list.emptyHint" />
          </p>
        </Panel>
      ) : (
        <ul className="grid gap-5 sm:grid-cols-2">
          {campaigns.map((campaign) => (
            <li key={campaign.id}>
              <Link
                to={campaign.href}
                className="block h-full rounded-scrap focus-visible:focus-ring"
              >
                <Panel className="flex h-full flex-col gap-3">
                  <span className="flex items-start justify-between gap-3">
                    <span
                      lang={campaign.nameLang}
                      className="font-display text-2xl leading-tight font-black uppercase italic wrap-anywhere"
                    >
                      {campaign.name}
                    </span>
                    <Badge tone={campaign.isGm ? 'red' : 'blue'} tilt="right">
                      <FormattedMessage id={campaign.membershipLabelId} />
                    </Badge>
                  </span>
                  <span className="text-ink-muted">
                    <FormattedMessage
                      id="campaigns.list.members"
                      values={{ count: campaign.memberCount }}
                    />
                  </span>
                </Panel>
              </Link>
            </li>
          ))}
        </ul>
      )}
      <Doodle shape="star" className="size-8 self-end text-hero-yellow" />
      {canCreate && (
        <CampaignNameDialog
          formId="new-campaign"
          titleId="campaigns.new.title"
          descriptionId="campaigns.new.description"
          submitId="campaigns.new.submit"
          {...create}
        />
      )}
    </div>
  );
}
