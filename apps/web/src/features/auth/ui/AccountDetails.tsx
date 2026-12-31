import { Avatar, Banner, LabelTag, Panel, Skeleton } from '@meridian/ui';
import { useId } from 'react';
import { FormattedMessage } from 'react-intl';
import type { MessageId } from '../../../shared/i18n';

export interface AccountView {
  displayName: string;
  nameLang: string | undefined;
  email: string;
  avatarUrl: string | undefined;
  /** What the user may do: one description per permission. */
  permissions: MessageId[];
}

export interface AccountDetailsProps {
  isLoading: boolean;
  account: AccountView | null;
}

/** The Account page: who is signed in (name, email, picture), as Google gave them. */
export function AccountDetails({ isLoading, account }: AccountDetailsProps) {
  const titleId = useId();
  const permissionsTitleId = useId();
  return (
    <div className="flex flex-col gap-6">
      <Banner as="h1" size="lg" tilt="right" className="self-start">
        <FormattedMessage id="auth.account.title" />
      </Banner>
      <Panel as="section" tone="paper-aged" aria-busy={isLoading} aria-labelledby={titleId}>
        <h2 id={titleId} className="mb-5">
          <LabelTag>
            <FormattedMessage id="auth.account.details" />
          </LabelTag>
        </h2>
        {isLoading || !account ? (
          <div className="flex flex-col gap-4 sm:flex-row sm:items-center">
            <Skeleton tone="paper" className="size-24" />
            <div className="flex-1 space-y-3">
              <Skeleton tone="paper" className="h-7 w-2/3" />
              <Skeleton tone="paper" className="h-6 w-3/4" />
            </div>
            <span className="sr-only">
              <FormattedMessage id="common.loading" />
            </span>
          </div>
        ) : (
          <div className="flex flex-col gap-5 sm:flex-row sm:items-center">
            <Avatar
              name={account.displayName}
              src={account.avatarUrl}
              lang={account.nameLang}
              size="lg"
              tilt="left"
            />
            <dl className="min-w-0 flex-1 space-y-3">
              <div>
                <dt className="font-display text-sm font-extrabold tracking-wider text-ink-muted uppercase italic">
                  <FormattedMessage id="auth.account.displayName" />
                </dt>
                <dd lang={account.nameLang} className="text-xl font-medium wrap-anywhere">
                  {account.displayName}
                </dd>
              </div>
              <div>
                <dt className="font-display text-sm font-extrabold tracking-wider text-ink-muted uppercase italic">
                  <FormattedMessage id="auth.account.email" />
                </dt>
                <dd className="wrap-anywhere">{account.email}</dd>
              </div>
            </dl>
          </div>
        )}
        <p className="mt-5 text-sm text-ink-muted">
          <FormattedMessage id="auth.account.fromGoogle" />
        </p>
      </Panel>
      {account && (
        <Panel as="section" tone="paper" aria-labelledby={permissionsTitleId}>
          <h2 id={permissionsTitleId} className="mb-4">
            <LabelTag>
              <FormattedMessage id="auth.account.permissions" />
            </LabelTag>
          </h2>
          {account.permissions.length === 0 ? (
            <p>
              <FormattedMessage id="auth.account.noPermissions" />
            </p>
          ) : (
            <ul className="list-inside list-disc space-y-1">
              {account.permissions.map((id) => (
                <li key={id}>
                  <FormattedMessage id={id} />
                </li>
              ))}
            </ul>
          )}
        </Panel>
      )}
    </div>
  );
}
