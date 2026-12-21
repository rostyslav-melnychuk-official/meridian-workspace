import {
  Avatar,
  Button,
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
  Skeleton,
} from '@meridian/ui';
import { FormattedMessage } from 'react-intl';
import { Link } from 'react-router';

export interface AccountMenuUser {
  /** As written by Google (any language). */
  displayName: string;
  /** `uk` for a Cyrillic name, so it is read and hyphenated as Ukrainian. */
  nameLang: string | undefined;
  avatarUrl: string | undefined;
}

export interface AccountMenuProps {
  isLoading: boolean;
  user: AccountMenuUser | null;
  signInHref: string;
  accountHref: string;
  /** The Campaigns screen, linked in the header for signed-in users. */
  campaignsHref: string;
  /** The Users screen, for holders of `identity.permission.manage`; null hides the item. */
  usersHref: string | null;
  isSigningOut: boolean;
  onSignOut: () => void;
}

/** The page frame's account corner: "Sign in" when signed out, else the user's menu. */
export function AccountMenu({
  isLoading,
  user,
  signInHref,
  accountHref,
  campaignsHref,
  usersHref,
  isSigningOut,
  onSignOut,
}: AccountMenuProps) {
  if (isLoading) {
    return (
      <div aria-busy="true" className="flex items-center">
        <Skeleton tone="paper" className="h-touch w-28" />
        <span className="sr-only">
          <FormattedMessage id="auth.menu.loading" />
        </span>
      </div>
    );
  }

  if (!user) {
    return (
      <Button asChild variant="accent" size="sm">
        <Link to={signInHref}>
          <FormattedMessage id="auth.menu.signIn" />
        </Link>
      </Button>
    );
  }

  return (
    <div className="flex min-w-0 items-center gap-3">
      <Button asChild variant="accent" size="sm">
        <Link to={campaignsHref}>
          <FormattedMessage id="auth.menu.campaigns" />
        </Link>
      </Button>
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <Button
            variant="paper"
            size="sm"
            loading={isSigningOut}
            className="max-w-full min-w-0 pl-1.5"
          >
            <Avatar name={user.displayName} src={user.avatarUrl} alt="" size="sm" />
            <span lang={user.nameLang} className="max-w-36 truncate sm:max-w-60">
              {user.displayName}
            </span>
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent>
          <DropdownMenuItem asChild>
            <Link to={accountHref}>
              <FormattedMessage id="auth.menu.account" />
            </Link>
          </DropdownMenuItem>
          {usersHref && (
            <DropdownMenuItem asChild>
              <Link to={usersHref}>
                <FormattedMessage id="auth.menu.users" />
              </Link>
            </DropdownMenuItem>
          )}
          <DropdownMenuItem onSelect={onSignOut}>
            <FormattedMessage id="auth.menu.signOut" />
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
    </div>
  );
}
