import { Avatar, Badge, Banner, Button, Checkbox, LabelTag, Panel, Skeleton } from '@meridian/ui';
import { useId } from 'react';
import { FormattedMessage, useIntl } from 'react-intl';
import type { MessageId } from '../../../shared/i18n';
import type { PermissionChange, UserRowView } from '../lib/users';

export interface UsersScreenProps {
  isLoading: boolean;
  errorMessageId: MessageId | null;
  users: UserRowView[];
  onRetry: () => void;
  onToggle: (change: PermissionChange) => void;
}

/** `/admin/users`: one card per user with a checkbox per grantable permission. */
export function UsersScreen({
  isLoading,
  errorMessageId,
  users,
  onRetry,
  onToggle,
}: UsersScreenProps) {
  return (
    <div className="flex flex-col gap-6">
      <Banner as="h1" size="lg" tilt="right" className="self-start">
        <FormattedMessage id="admin.users.title" />
      </Banner>
      <p className="max-w-prose">
        <FormattedMessage id="admin.users.intro" />
      </p>
      {isLoading ? (
        <Panel tone="paper-aged" aria-busy="true" className="space-y-3">
          <Skeleton tone="paper" className="h-8 w-1/2" />
          <Skeleton tone="paper" className="h-24 w-full" />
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
      ) : users.length === 0 ? (
        <Panel tone="paper-aged">
          <p>
            <FormattedMessage id="admin.users.empty" />
          </p>
        </Panel>
      ) : (
        <ul className="grid gap-5 lg:grid-cols-2">
          {users.map((user) => (
            <li key={user.id}>
              <UserCard user={user} onToggle={onToggle} />
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

function UserCard({
  user,
  onToggle,
}: {
  user: UserRowView;
  onToggle: UsersScreenProps['onToggle'];
}) {
  const intl = useIntl();
  const id = useId();
  return (
    <Panel as="article" tone="paper-aged" aria-labelledby={`${id}-name`} className="h-full">
      <div className="mb-4 flex items-center gap-3">
        <Avatar name={user.displayName} src={user.avatarUrl} lang={user.nameLang} alt="" />
        <div className="min-w-0 flex-1">
          <h2 id={`${id}-name`} lang={user.nameLang} className="text-lg font-medium wrap-anywhere">
            {user.displayName}
          </h2>
          <p className="text-sm text-ink-muted wrap-anywhere">{user.email}</p>
        </div>
        {user.managesPermissions && (
          <Badge tone="red" tilt="right">
            <FormattedMessage id="admin.users.admin" />
          </Badge>
        )}
      </div>
      <fieldset>
        <legend className="mb-2">
          <LabelTag>
            <FormattedMessage id="admin.users.permissions" />
          </LabelTag>
          <span className="sr-only">
            {intl.formatMessage({ id: 'admin.users.permissionsOf' }, { name: user.displayName })}
          </span>
        </legend>
        <ul className="space-y-3">
          {user.permissions.map((p) => {
            const boxId = `${id}-${p.permission}`;
            return (
              <li key={p.permission} className="flex items-center gap-3">
                <Checkbox
                  id={boxId}
                  checked={p.granted}
                  onCheckedChange={(checked) => {
                    onToggle({
                      userId: user.id,
                      permission: p.permission,
                      granted: checked === true,
                    });
                  }}
                />
                <label htmlFor={boxId} className="cursor-pointer">
                  {p.label}
                </label>
              </li>
            );
          })}
        </ul>
      </fieldset>
      {user.managesPermissions && (
        <p className="mt-4 text-sm text-ink-muted">
          <FormattedMessage id="admin.users.adminHint" />
        </p>
      )}
    </Panel>
  );
}
