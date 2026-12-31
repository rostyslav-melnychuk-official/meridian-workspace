import { screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { renderUi } from '../../../test/render';
import { AccountDetails } from './AccountDetails';

describe('AccountDetails', () => {
  it('shows skeletons while loading', () => {
    const { container } = renderUi(<AccountDetails isLoading account={null} />);

    expect(screen.getByRole('region', { name: 'Your details' })).toHaveAttribute(
      'aria-busy',
      'true',
    );
    expect(container).toMatchSnapshot();
  });

  it('authentication › Signed-in user opens the Account page', () => {
    const { container } = renderUi(
      <AccountDetails
        isLoading={false}
        account={{
          displayName: 'Чемпіон Сили',
          nameLang: 'uk',
          email: 'champion@example.com',
          avatarUrl: 'https://example.com/champion.png',
          permissions: [],
        }}
      />,
    );

    expect(screen.getByRole('heading', { level: 1, name: 'Account' })).toBeInTheDocument();
    expect(screen.getByRole('img', { name: 'Чемпіон Сили' })).toBeInTheDocument();
    expect(screen.getByText('Чемпіон Сили', { selector: 'dd' })).toHaveAttribute('lang', 'uk');
    expect(screen.getByText('champion@example.com')).toBeInTheDocument();
    expect(container).toMatchSnapshot();
  });

  const account = {
    displayName: 'Чемпіон Сили',
    nameLang: 'uk',
    email: 'champion@example.com',
    avatarUrl: undefined,
  };

  it('access-control › User sees their permissions on the Account page', () => {
    const { container } = renderUi(
      <AccountDetails
        isLoading={false}
        account={{
          ...account,
          permissions: ['permission.game.campaign.create', 'permission.activity.history.read'],
        }}
      />,
    );

    const panel = screen.getByRole('region', { name: 'What you can do' });
    expect(panel).toHaveTextContent('Create campaigns, becoming their GM');
    expect(panel).toHaveTextContent('Read the change history of any sheet');
    expect(container).toMatchSnapshot();
  });

  it('access-control › User without permissions sees none', () => {
    renderUi(<AccountDetails isLoading={false} account={{ ...account, permissions: [] }} />);

    expect(screen.getByRole('region', { name: 'What you can do' })).toHaveTextContent(
      'No special permissions yet.',
    );
  });

  it('localization › Permissions in Ukrainian', () => {
    renderUi(
      <AccountDetails
        isLoading={false}
        account={{ ...account, permissions: ['permission.game.campaign.create'] }}
      />,
      { language: 'uk' },
    );

    expect(screen.getByRole('region', { name: 'Що вам дозволено' })).toHaveTextContent(
      'Створювати кампанії та ставати в них Майстром',
    );
  });
});
