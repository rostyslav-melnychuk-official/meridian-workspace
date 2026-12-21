import { CreateCampaignRequestSchema } from '@meridian/api-schemas';
import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router';
import { describe, expect, it, vi } from 'vitest';
import { aCampaignSummary } from '../../../test/fixtures';
import { renderUi } from '../../../test/render';
import { renderInForm } from '../../../test/render-in-form';
import { toCampaignCard } from '../lib/campaigns';
import { CampaignsScreen, type CampaignsScreenProps } from './CampaignsScreen';

const base: CampaignsScreenProps = {
  isLoading: false,
  errorMessageId: null,
  campaigns: [
    toCampaignCard(aCampaignSummary({ myMembership: 'gm', memberCount: 1 })),
    toCampaignCard(
      aCampaignSummary({ id: '3b8e5d4c-1f6a-4c9d-8e3f-2a4b5c6d7e03', name: 'Night Shift' }),
    ),
  ],
  onRetry: vi.fn(),
  canCreate: false,
  create: {
    open: false,
    onOpenChange: vi.fn(),
    onSubmit: vi.fn(),
    isSubmitting: false,
    formErrorId: null,
  },
};

describe('CampaignsScreen', () => {
  it('shows a placeholder while loading', () => {
    const { container } = renderUi(<CampaignsScreen {...base} isLoading campaigns={[]} />);

    expect(screen.getByText('Loading…')).toBeInTheDocument();
    expect(container).toMatchSnapshot();
  });

  it('campaigns › Player sees their campaigns', () => {
    const { container } = renderUi(<CampaignsScreen {...base} />);

    const links = screen.getAllByRole('link');
    expect(links.map((l) => l.getAttribute('href'))).toEqual([
      base.campaigns[0]?.href,
      base.campaigns[1]?.href,
    ]);
    expect(links[0]).toHaveTextContent('Нові героїGM1 member');
    expect(links[1]).toHaveTextContent('Night ShiftPlayer3 members');
    expect(screen.getByText('Нові герої')).toHaveAttribute('lang', 'uk');
    expect(screen.queryByRole('button', { name: 'New campaign' })).not.toBeInTheDocument();
    expect(container).toMatchSnapshot();
  });

  it('campaigns › User without campaigns sees how to start', () => {
    const { container } = renderUi(<CampaignsScreen {...base} campaigns={[]} />);

    expect(screen.getByText('You aren’t in any campaign yet.')).toBeInTheDocument();
    expect(screen.getByText(/invite link/)).toBeInTheDocument();
    expect(container).toMatchSnapshot();
  });

  it('shows the error with a retry', async () => {
    const onRetry = vi.fn();
    const { container } = renderUi(
      <CampaignsScreen {...base} errorMessageId="error.SERVICE_UNAVAILABLE" onRetry={onRetry} />,
    );

    expect(screen.getByRole('alert')).toHaveTextContent('The server is busy');
    await userEvent.click(screen.getByRole('button', { name: 'Try again' }));
    expect(onRetry).toHaveBeenCalled();
    expect(container).toMatchSnapshot();
  });

  it('opens "New campaign" for a GM', async () => {
    const onOpenChange = vi.fn();
    renderUi(<CampaignsScreen {...base} canCreate create={{ ...base.create, onOpenChange }} />);

    await userEvent.click(screen.getByRole('button', { name: 'New campaign' }));

    expect(onOpenChange).toHaveBeenCalledWith(true);
  });

  it('campaigns › GM creates a campaign on the Campaigns screen', async () => {
    const { onValid } = renderInForm(
      ({ onSubmit }) => (
        <MemoryRouter>
          <CampaignsScreen {...base} canCreate create={{ ...base.create, open: true, onSubmit }} />
        </MemoryRouter>
      ),
      { schema: CreateCampaignRequestSchema, defaultValues: { name: '' } },
    );
    const dialog = await screen.findByRole('dialog', { name: 'New campaign' });
    expect(dialog).toMatchSnapshot();

    await userEvent.click(screen.getByRole('button', { name: 'Create campaign' }));
    expect(await screen.findByRole('alert')).toHaveTextContent('Fill this in.');
    expect(onValid).not.toHaveBeenCalled();

    await userEvent.type(screen.getByLabelText('Campaign name'), 'Нові герої');
    await userEvent.click(screen.getByRole('button', { name: 'Create campaign' }));
    expect(onValid).toHaveBeenCalledWith({ name: 'Нові герої' });
  });

  it('shows a refused create in the dialog', async () => {
    renderInForm(
      () => (
        <MemoryRouter>
          <CampaignsScreen
            {...base}
            canCreate
            create={{ ...base.create, open: true, formErrorId: 'error.PERMISSION_REQUIRED' }}
          />
        </MemoryRouter>
      ),
      { schema: CreateCampaignRequestSchema, defaultValues: { name: '' } },
    );

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'You don’t have the permission to do that.',
    );
  });
});
