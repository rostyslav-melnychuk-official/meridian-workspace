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
        }}
      />,
    );

    expect(screen.getByRole('heading', { level: 1, name: 'Account' })).toBeInTheDocument();
    expect(screen.getByRole('img', { name: 'Чемпіон Сили' })).toBeInTheDocument();
    expect(screen.getByText('Чемпіон Сили', { selector: 'dd' })).toHaveAttribute('lang', 'uk');
    expect(screen.getByText('champion@example.com')).toBeInTheDocument();
    expect(container).toMatchSnapshot();
  });
});
