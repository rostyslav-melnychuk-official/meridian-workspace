import { screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { aCampaignDetail, GM_ID } from '../../../test/fixtures';
import { renderUi } from '../../../test/render';
import { toCampaignView } from '../lib/campaigns';
import { CampaignScreen, type CampaignScreenProps } from './CampaignScreen';

const ORIGIN = 'https://meridian.example';
const PLAYER_ID = '0b9e3a51-6a9b-4c55-9d2a-8f7f3e0c1a11';
const gmView = toCampaignView(aCampaignDetail(), GM_ID, ORIGIN);
const { inviteCode: _code, ...asPlayer } = aCampaignDetail({ myMembership: 'player' });
const playerView = toCampaignView(asPlayer, PLAYER_ID, ORIGIN);

const base: CampaignScreenProps = {
  isLoading: false,
  isNotFound: false,
  errorMessageId: null,
  campaign: gmView,
  campaignsHref: '/campaigns',
  onRetry: vi.fn(),
  onCopyInvite: vi.fn(),
  onRegenerateInvite: vi.fn(),
  isRegenerating: false,
  rename: {
    open: false,
    onOpenChange: vi.fn(),
    onSubmit: vi.fn(),
    isSubmitting: false,
    formErrorId: null,
  },
  onRemoveMember: vi.fn(),
  onLeave: vi.fn(),
  removingUserId: null,
};

function members() {
  const list = screen.getByRole('region', { name: 'Members' });
  return within(list).getAllByRole('listitem');
}

describe('CampaignScreen', () => {
  it('shows a placeholder while loading', () => {
    const { container } = renderUi(<CampaignScreen {...base} isLoading campaign={null} />);

    expect(screen.getByText('Loading…')).toBeInTheDocument();
    expect(container).toMatchSnapshot();
  });

  it('says so when the campaign is not found', () => {
    const { container } = renderUi(<CampaignScreen {...base} isNotFound campaign={null} />);

    expect(screen.getByRole('alert')).toHaveTextContent('doesn’t exist, or you aren’t a member');
    expect(screen.queryByRole('button', { name: 'Try again' })).not.toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'All campaigns' })).toHaveAttribute(
      'href',
      '/campaigns',
    );
    expect(container).toMatchSnapshot();
  });

  it('campaigns › GM sees the invite link', async () => {
    const onCopyInvite = vi.fn();
    const { container } = renderUi(<CampaignScreen {...base} onCopyInvite={onCopyInvite} />);

    expect(screen.getByRole('textbox', { name: 'Invite link' })).toHaveValue(
      'https://meridian.example/join/Ab3_dE-fGh1jK2lM3nO4pQ',
    );
    await userEvent.click(screen.getByRole('button', { name: 'Copy link' }));
    expect(onCopyInvite).toHaveBeenCalled();
    expect(screen.getByRole('button', { name: 'Rename' })).toBeInTheDocument();
    expect(container).toMatchSnapshot();
  });

  it('asks before making a new invite link', async () => {
    const onRegenerateInvite = vi.fn();
    renderUi(<CampaignScreen {...base} onRegenerateInvite={onRegenerateInvite} />);

    await userEvent.click(screen.getByRole('button', { name: 'New link' }));
    const dialog = await screen.findByRole('dialog', { name: 'Make a new invite link?' });
    expect(onRegenerateInvite).not.toHaveBeenCalled();
    await userEvent.click(within(dialog).getByRole('button', { name: 'Make a new link' }));

    expect(onRegenerateInvite).toHaveBeenCalledTimes(1);
  });

  it('asks before removing a player, then removes them', async () => {
    const onRemoveMember = vi.fn();
    renderUi(<CampaignScreen {...base} onRemoveMember={onRemoveMember} />);

    await userEvent.click(screen.getByRole('button', { name: 'Remove Чемпіон Сили' }));
    const dialog = await screen.findByRole('dialog', { name: 'Remove Чемпіон Сили?' });
    await userEvent.click(within(dialog).getByRole('button', { name: 'Remove' }));

    expect(onRemoveMember).toHaveBeenCalledWith(PLAYER_ID);
    expect(screen.queryByRole('button', { name: 'Remove Ростислав' })).not.toBeInTheDocument();
  });

  it('campaigns › Player does not see the invite link', async () => {
    const onLeave = vi.fn();
    const { container } = renderUi(
      <CampaignScreen {...base} campaign={playerView} onLeave={onLeave} />,
    );

    expect(screen.queryByRole('textbox', { name: 'Invite link' })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Rename' })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /^Remove/ })).not.toBeInTheDocument();
    expect(container).toMatchSnapshot();

    await userEvent.click(screen.getByRole('button', { name: 'Leave campaign' }));
    const dialog = await screen.findByRole('dialog', { name: 'Leave this campaign?' });
    await userEvent.click(within(dialog).getByRole('button', { name: 'Leave' }));
    expect(onLeave).toHaveBeenCalled();
  });

  it('campaigns › Ukrainian names are shown as written', () => {
    renderUi(<CampaignScreen {...base} campaign={playerView} />);

    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent('Нові герої');
    expect(screen.getByRole('heading', { level: 1 })).toHaveAttribute('lang', 'uk');
    const [gm, me, rookie] = members();
    expect(gm).toHaveTextContent(/Ростислав\s*GM$/);
    expect(within(gm as HTMLElement).getByText('Ростислав')).toHaveAttribute('lang', 'uk');
    expect(me).toHaveTextContent(/Чемпіон Сили \(you\)\s*Player$/);
    expect(within(rookie as HTMLElement).getByText('Rookie')).toHaveAttribute('lang', 'en');
  });
});
