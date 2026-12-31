import { Avatar, Badge, Banner, Button, Input, LabelTag, Panel, Skeleton } from '@meridian/ui';
import { useId, useState, type ReactNode } from 'react';
import { FormattedMessage, useIntl } from 'react-intl';
import { Link } from 'react-router';
import type { MessageId } from '../../../shared/i18n';
import type { CampaignView, MemberView } from '../lib/campaigns';
import { CampaignNameDialog, type CampaignNameFormProps } from './CampaignNameDialog';
import { ConfirmDialog } from '../../../shared/ui/ConfirmDialog';
import { NamedMessage } from '../../../shared/ui/NamedMessage';

export interface CampaignScreenProps {
  isLoading: boolean;
  /** No such campaign, or the viewer isn't a member. */
  isNotFound: boolean;
  errorMessageId: MessageId | null;
  campaign: CampaignView | null;
  campaignsHref: string;
  onRetry: () => void;
  onCopyInvite: () => void;
  onRegenerateInvite: () => void;
  isRegenerating: boolean;
  rename: CampaignNameFormProps;
  onRemoveMember: (userId: string) => void;
  onLeave: () => void;
  /** The member being removed (or leaving) right now. */
  removingUserId: string | null;
  /** The sheets feature's Characters panel, laid out by the page; shown once the campaign is. */
  charactersPanel?: ReactNode;
}

type Confirming =
  { kind: 'regenerate' } | { kind: 'leave' } | { kind: 'remove'; member: MemberView };

/**
 * `/campaigns/:campaignId`: the campaign's members; for its GM the invite link (copy, new link),
 * rename and remove; for a player "Leave campaign". Built for a phone at the table.
 */
export function CampaignScreen({
  isLoading,
  isNotFound,
  errorMessageId,
  campaign,
  campaignsHref,
  onRetry,
  onCopyInvite,
  onRegenerateInvite,
  isRegenerating,
  rename,
  onRemoveMember,
  onLeave,
  removingUserId,
  charactersPanel,
}: CampaignScreenProps) {
  const intl = useIntl();
  const [confirming, setConfirming] = useState<Confirming | null>(null);
  const membersTitleId = useId();

  return (
    <div className="flex flex-col gap-6">
      <Button asChild variant="paper" size="sm" className="self-start">
        <Link to={campaignsHref}>
          <FormattedMessage id="campaigns.detail.back" />
        </Link>
      </Button>
      {isLoading ? (
        <Panel tone="paper-aged" aria-busy="true" className="space-y-3">
          <Skeleton tone="paper" className="h-10 w-2/3" />
          <Skeleton tone="paper" className="h-10 w-full" />
          <Skeleton tone="paper" className="h-10 w-full" />
          <span className="sr-only">
            <FormattedMessage id="common.loading" />
          </span>
        </Panel>
      ) : isNotFound ? (
        <Panel edge="torn">
          <p role="alert">
            <FormattedMessage id="campaigns.detail.notFound" />
          </p>
        </Panel>
      ) : errorMessageId || !campaign ? (
        <Panel edge="torn" className="space-y-4">
          <p role="alert">
            <FormattedMessage id={errorMessageId ?? 'error.INTERNAL'} />
          </p>
          <Button variant="paper" onClick={onRetry}>
            <FormattedMessage id="common.retry" />
          </Button>
        </Panel>
      ) : (
        <>
          <div className="flex flex-wrap items-center gap-4">
            <Banner
              as="h1"
              size="lg"
              tilt="right"
              lang={campaign.nameLang}
              className="max-w-full wrap-anywhere"
            >
              {campaign.name}
            </Banner>
            {campaign.isGm && (
              <Button
                variant="paper"
                size="sm"
                onClick={() => {
                  rename.onOpenChange(true);
                }}
              >
                <FormattedMessage id="campaigns.rename.action" />
              </Button>
            )}
          </div>

          {campaign.inviteUrl && (
            <InvitePanel
              url={campaign.inviteUrl}
              onCopy={onCopyInvite}
              onRegenerate={() => {
                setConfirming({ kind: 'regenerate' });
              }}
              isRegenerating={isRegenerating}
            />
          )}

          {charactersPanel}

          <Panel as="section" tone="paper-aged" aria-labelledby={membersTitleId}>
            <h2 id={membersTitleId} className="mb-4">
              <LabelTag>
                <FormattedMessage id="campaigns.detail.members" />
              </LabelTag>
            </h2>
            <ul className="divide-y-2 divide-ink/20">
              {campaign.members.map((member) => (
                <li key={member.userId} className="flex items-center gap-3 py-3">
                  <Avatar
                    name={member.displayName}
                    src={member.avatarUrl}
                    lang={member.nameLang}
                    alt=""
                    size="sm"
                  />
                  <span className="min-w-0 flex-1">
                    <span lang={member.nameLang} className="font-medium wrap-anywhere">
                      {member.displayName}
                    </span>{' '}
                    {member.isMe && (
                      <span className="text-ink-muted">
                        <FormattedMessage id="campaigns.detail.you" />
                      </span>
                    )}
                  </span>
                  <Badge tone={member.isGm ? 'red' : 'blue'}>
                    <FormattedMessage id={member.membershipLabelId} />
                  </Badge>
                  {member.canRemove && (
                    <Button
                      variant="paper"
                      size="sm"
                      loading={removingUserId === member.userId}
                      aria-label={intl.formatMessage(
                        { id: 'campaigns.remove.action' },
                        { name: member.displayName },
                      )}
                      onClick={() => {
                        setConfirming({ kind: 'remove', member });
                      }}
                    >
                      <FormattedMessage id="campaigns.remove.confirm" />
                    </Button>
                  )}
                </li>
              ))}
            </ul>
          </Panel>

          {!campaign.isGm && (
            <Button
              variant="paper"
              className="self-start"
              loading={removingUserId !== null}
              onClick={() => {
                setConfirming({ kind: 'leave' });
              }}
            >
              <FormattedMessage id="campaigns.leave.action" />
            </Button>
          )}

          {campaign.isGm && (
            <CampaignNameDialog
              formId="rename-campaign"
              titleId="campaigns.rename.title"
              submitId="campaigns.rename.submit"
              {...rename}
            />
          )}
          <ConfirmDialog
            open={confirming !== null}
            onOpenChange={(open) => {
              if (!open) setConfirming(null);
            }}
            {...confirmTexts(confirming, intl.formatMessage)}
            onConfirm={() => {
              if (confirming?.kind === 'regenerate') onRegenerateInvite();
              else if (confirming?.kind === 'leave') onLeave();
              else if (confirming?.kind === 'remove') onRemoveMember(confirming.member.userId);
            }}
          />
        </>
      )}
    </div>
  );
}

function confirmTexts(
  confirming: Confirming | null,
  format: ReturnType<typeof useIntl>['formatMessage'],
) {
  switch (confirming?.kind) {
    case 'remove': {
      const name = confirming.member.displayName;
      return {
        title: <NamedMessage id="campaigns.remove.title" name={name} />,
        description: format({ id: 'campaigns.remove.description' }),
        confirmLabel: format({ id: 'campaigns.remove.confirm' }),
      };
    }
    case 'leave':
      return {
        title: format({ id: 'campaigns.leave.title' }),
        description: format({ id: 'campaigns.leave.description' }),
        confirmLabel: format({ id: 'campaigns.leave.confirm' }),
      };
    default:
      return {
        title: format({ id: 'campaigns.invite.regenerateTitle' }),
        description: format({ id: 'campaigns.invite.regenerateDescription' }),
        confirmLabel: format({ id: 'campaigns.invite.regenerateConfirm' }),
      };
  }
}

/** The GM's invite link, read-only and selectable, with "Copy link" and "New link". */
function InvitePanel({
  url,
  onCopy,
  onRegenerate,
  isRegenerating,
}: {
  url: string;
  onCopy: () => void;
  onRegenerate: () => void;
  isRegenerating: boolean;
}) {
  const inputId = useId();
  const titleId = useId();
  return (
    <Panel as="section" aria-labelledby={titleId} className="space-y-3">
      <h2 id={titleId}>
        <LabelTag tone="red">
          <FormattedMessage id="campaigns.invite.title" />
        </LabelTag>
      </h2>
      <p className="text-sm text-ink-muted">
        <FormattedMessage id="campaigns.invite.hint" />
      </p>
      <label htmlFor={inputId} className="sr-only">
        <FormattedMessage id="campaigns.invite.label" />
      </label>
      <Input
        id={inputId}
        readOnly
        value={url}
        onFocus={(event) => {
          event.currentTarget.select();
        }}
      />
      <div className="flex flex-col gap-3 sm:flex-row">
        <Button variant="secondary" onClick={onCopy}>
          <FormattedMessage id="campaigns.invite.copy" />
        </Button>
        <Button variant="paper" loading={isRegenerating} onClick={onRegenerate}>
          <FormattedMessage id="campaigns.invite.regenerate" />
        </Button>
      </div>
    </Panel>
  );
}
