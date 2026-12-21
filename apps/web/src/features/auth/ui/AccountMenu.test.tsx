import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { renderUi } from '../../../test/render';
import { AccountMenu, type AccountMenuProps } from './AccountMenu';

const base: AccountMenuProps = {
  isLoading: false,
  user: null,
  signInHref: '/sign-in?returnTo=%2Fheroes',
  accountHref: '/account',
  campaignsHref: '/campaigns',
  usersHref: null,
  isSigningOut: false,
  onSignOut: vi.fn(),
};

const champion = { displayName: 'Чемпіон Сили', nameLang: 'uk', avatarUrl: undefined };

describe('AccountMenu', () => {
  it('holds its place while the session loads', () => {
    const { container } = renderUi(<AccountMenu {...base} isLoading />);

    expect(screen.queryByRole('link')).not.toBeInTheDocument();
    expect(container).toMatchSnapshot();
  });

  it('authentication › Signed-out visitor sees the sign-in option', () => {
    const { container } = renderUi(<AccountMenu {...base} />);

    expect(screen.getByRole('link', { name: 'Sign in' })).toHaveAttribute(
      'href',
      '/sign-in?returnTo=%2Fheroes',
    );
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
    expect(container).toMatchSnapshot();
  });

  it('shows the signed-in user with their name as written', () => {
    const { container } = renderUi(<AccountMenu {...base} user={champion} />);

    const trigger = screen.getByRole('button', { name: 'Чемпіон Сили' });
    expect(trigger).toHaveAttribute('aria-haspopup', 'menu');
    expect(screen.getByText('Чемпіон Сили')).toHaveAttribute('lang', 'uk');
    expect(container).toMatchSnapshot();
  });

  it('opens the menu with Account and Sign out', async () => {
    renderUi(<AccountMenu {...base} user={champion} />);

    await userEvent.click(screen.getByRole('button', { name: 'Чемпіон Сили' }));

    expect(await screen.findByRole('menuitem', { name: 'Account' })).toHaveAttribute(
      'href',
      '/account',
    );
    expect(screen.getByRole('menuitem', { name: 'Sign out' })).toBeInTheDocument();
    // access-control › Non-admin cannot open the Users screen: no link to it.
    expect(screen.queryByRole('menuitem', { name: 'Users' })).not.toBeInTheDocument();
  });

  it('links to the Users screen for a user who manages permissions', async () => {
    renderUi(<AccountMenu {...base} user={champion} usersHref="/admin/users" />);

    await userEvent.click(screen.getByRole('button', { name: 'Чемпіон Сили' }));

    expect(await screen.findByRole('menuitem', { name: 'Users' })).toHaveAttribute(
      'href',
      '/admin/users',
    );
  });

  it('authentication › User signs out', async () => {
    const onSignOut = vi.fn();
    renderUi(<AccountMenu {...base} user={champion} onSignOut={onSignOut} />);

    await userEvent.click(screen.getByRole('button', { name: 'Чемпіон Сили' }));
    await userEvent.click(await screen.findByRole('menuitem', { name: 'Sign out' }));

    expect(onSignOut).toHaveBeenCalledOnce();
  });

  it('shows the sign-out in progress', () => {
    renderUi(<AccountMenu {...base} user={champion} isSigningOut />);

    expect(screen.getByRole('button', { name: 'Чемпіон Сили' })).toHaveAttribute(
      'aria-busy',
      'true',
    );
  });
});
