import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { renderUi } from '../../../test/render';
import { JoinScreen, type InviteView, type JoinScreenProps } from './JoinScreen';

const invite: InviteView = {
  campaignName: 'Нові герої',
  campaignNameLang: 'uk',
  gmName: 'Ростислав',
  gmNameLang: 'uk',
  alreadyMember: false,
  campaignHref: '/campaigns/c1',
};

const base: JoinScreenProps = {
  isLoading: false,
  isInvalid: false,
  errorMessageId: null,
  invite,
  campaignsHref: '/campaigns',
  onRetry: vi.fn(),
  onJoin: vi.fn(),
  isJoining: false,
};

describe('JoinScreen', () => {
  it('shows a placeholder while loading', () => {
    const { container } = renderUi(<JoinScreen {...base} isLoading invite={null} />);

    expect(screen.getByText('Loading…')).toBeInTheDocument();
    expect(container).toMatchSnapshot();
  });

  it('campaigns › Invite preview shows the campaign', async () => {
    const onJoin = vi.fn();
    const { container } = renderUi(<JoinScreen {...base} onJoin={onJoin} />);

    expect(screen.getByRole('heading', { name: 'Нові герої' })).toHaveAttribute('lang', 'uk');
    expect(screen.getByText('GM:', { exact: false })).toHaveTextContent('GM: Ростислав');
    expect(container).toMatchSnapshot();

    await userEvent.click(screen.getByRole('button', { name: 'Join campaign' }));
    expect(onJoin).toHaveBeenCalled();
  });

  it('offers "Open campaign" to a member', () => {
    const { container } = renderUi(
      <JoinScreen {...base} invite={{ ...invite, alreadyMember: true }} />,
    );

    expect(screen.getByRole('link', { name: 'Open campaign' })).toHaveAttribute(
      'href',
      '/campaigns/c1',
    );
    expect(screen.queryByRole('button', { name: 'Join campaign' })).not.toBeInTheDocument();
    expect(container).toMatchSnapshot();
  });

  it('campaigns › Unknown invite code', () => {
    const { container } = renderUi(<JoinScreen {...base} isInvalid invite={null} />);

    expect(screen.getByRole('alert')).toHaveTextContent('This invite link doesn’t work.');
    expect(screen.queryByText('Нові герої')).not.toBeInTheDocument();
    expect(container).toMatchSnapshot();
  });

  it('shows other errors with a retry', () => {
    const { container } = renderUi(
      <JoinScreen {...base} invite={null} errorMessageId="error.NETWORK_ERROR" />,
    );

    expect(screen.getByRole('alert')).toHaveTextContent('No connection');
    expect(screen.getByRole('button', { name: 'Try again' })).toBeInTheDocument();
    expect(container).toMatchSnapshot();
  });
});
