import {
  Avatar,
  Badge,
  Banner,
  Button,
  DropdownMenu,
  DropdownMenuCheckboxItem,
  DropdownMenuContent,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
  Panel,
  Skeleton,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@meridian/ui';
import { ChevronDownIcon } from 'lucide-react';
import { FormattedMessage, useIntl } from 'react-intl';
import type { MessageId } from '../../../shared/i18n';
import { NamedMessage } from '../../../shared/ui/NamedMessage';
import type { PermissionChange, UserRowView } from '../lib/users';

export interface UsersScreenProps {
  isLoading: boolean;
  errorMessageId: MessageId | null;
  users: UserRowView[];
  onRetry: () => void;
  onToggle: (change: PermissionChange) => void;
}

/**
 * `/admin/users`: a table of users with the permissions each holds and a menu per row to tick or
 * untick them. Built for desktop; on a narrow screen the table scrolls sideways (access-control
 * spec, Users screen).
 */
export function UsersScreen({
  isLoading,
  errorMessageId,
  users,
  onRetry,
  onToggle,
}: UsersScreenProps) {
  const intl = useIntl();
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
          <Skeleton tone="paper" className="h-8 w-full" />
          <Skeleton tone="paper" className="h-8 w-full" />
          <Skeleton tone="paper" className="h-8 w-full" />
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
        <>
          <Table aria-label={intl.formatMessage({ id: 'admin.users.table' })}>
            <TableHeader>
              <TableRow>
                <TableHead>
                  <FormattedMessage id="admin.users.user" />
                </TableHead>
                <TableHead>
                  <FormattedMessage id="admin.users.email" />
                </TableHead>
                <TableHead>
                  <FormattedMessage id="admin.users.permissions" />
                </TableHead>
                <TableHead>
                  <span className="sr-only">
                    <FormattedMessage id="admin.users.change" />
                  </span>
                </TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {users.map((user) => (
                <UserRow key={user.id} user={user} onToggle={onToggle} />
              ))}
            </TableBody>
          </Table>
          {users.some((user) => user.managesPermissions) && (
            <p className="max-w-prose text-sm">
              <FormattedMessage id="admin.users.adminHint" />
            </p>
          )}
        </>
      )}
    </div>
  );
}

function UserRow({
  user,
  onToggle,
}: {
  user: UserRowView;
  onToggle: UsersScreenProps['onToggle'];
}) {
  const granted = user.permissions.filter((p) => p.granted);
  return (
    <TableRow>
      <TableCell>
        <span className="flex items-center gap-3">
          <Avatar
            name={user.displayName}
            src={user.avatarUrl}
            lang={user.nameLang}
            alt=""
            size="sm"
          />
          <span lang={user.nameLang} className="font-medium">
            {user.displayName}
          </span>
          {user.managesPermissions && (
            <Badge tone="red" tilt="right">
              <FormattedMessage id="admin.users.admin" />
            </Badge>
          )}
        </span>
      </TableCell>
      <TableCell className="text-ink-muted">{user.email}</TableCell>
      <TableCell>
        {granted.length === 0 ? (
          <span className="text-ink-muted">
            <FormattedMessage id="admin.users.none" />
          </span>
        ) : (
          <ul className="space-y-0.5 text-sm">
            {granted.map((p) => (
              <li key={p.permission}>
                <FormattedMessage id={p.labelId} />
              </li>
            ))}
          </ul>
        )}
      </TableCell>
      <TableCell className="text-right">
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button variant="paper" size="sm">
              <FormattedMessage id="admin.users.permissions" />{' '}
              <span className="sr-only">
                <NamedMessage id="admin.users.permissionsOf" name={user.displayName} />
              </span>
              <ChevronDownIcon aria-hidden strokeWidth={3} className="size-4" />
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent className="w-80">
            <DropdownMenuLabel lang={user.nameLang}>{user.displayName}</DropdownMenuLabel>
            <DropdownMenuSeparator />
            {user.permissions.map((p) => (
              <DropdownMenuCheckboxItem
                key={p.permission}
                checked={p.granted}
                // Stay open, so the admin can tick several in a row.
                onSelect={(event) => {
                  event.preventDefault();
                }}
                onCheckedChange={(checked) => {
                  onToggle({ userId: user.id, permission: p.permission, granted: checked });
                }}
              >
                <FormattedMessage id={p.labelId} />
              </DropdownMenuCheckboxItem>
            ))}
          </DropdownMenuContent>
        </DropdownMenu>
      </TableCell>
    </TableRow>
  );
}
