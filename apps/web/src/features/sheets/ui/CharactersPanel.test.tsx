import { screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { aCampaignDetail, aSheetSummary, CAMPAIGN_ID } from '../../../test/fixtures';
import { renderInForm } from '../../../test/render-in-form';
import { renderUi } from '../../../test/render';
import { toPlayerOptions, toSheetRow } from '../lib/sheets';
import { CharactersPanel, type CharactersPanelProps } from './CharactersPanel';
import { CreateSheetRequestSchema } from '@meridian/api-schemas';
import { MemoryRouter } from 'react-router';

const ROOKIE_ID = '7a3e9c10-2d4b-4f6a-9b8c-1e2f3a4b5c6d';
const gmRows = [
  aSheetSummary({
    id: '9a1b2c3d-4e5f-4a6b-8c7d-9e0f1a2b3c02',
    heroName: 'Rocket Girl',
    powerReserve: 1,
    assignee: { userId: ROOKIE_ID, displayName: 'Rookie', isMember: true },
  }),
  aSheetSummary({
    id: '9a1b2c3d-4e5f-4a6b-8c7d-9e0f1a2b3c03',
    heroName: 'Стратег',
    powerReserve: 4,
    assignee: {
      userId: '5d1c2f9e-3b7a-4e0d-8a61-2c9b7f4e1d22',
      displayName: 'Тактик',
      isMember: false,
    },
  }),
  aSheetSummary({
    id: '9a1b2c3d-4e5f-4a6b-8c7d-9e0f1a2b3c01',
    heroName: 'Тінь',
    powerReserve: 0,
    assignee: null,
  }),
  aSheetSummary({
    id: '9a1b2c3d-4e5f-4a6b-8c7d-9e0f1a2b3c04',
    heroName: 'Полум’я',
    status: 'archived',
    powerReserve: 5,
    assignee: null,
  }),
].map((sheet) => toSheetRow(CAMPAIGN_ID, sheet));

const base: CharactersPanelProps = {
  isLoading: false,
  errorMessageId: null,
  onRetry: vi.fn(),
  isGm: true,
  rows: gmRows,
  canCreate: true,
  players: toPlayerOptions(aCampaignDetail()),
  create: {
    open: false,
    onOpenChange: vi.fn(),
    onSubmit: vi.fn(),
    isSubmitting: false,
    formErrorId: null,
  },
  onAssign: vi.fn(),
  onSetStatus: vi.fn(),
  onDelete: vi.fn(),
  busySheetId: null,
};

const playerRow = toSheetRow(CAMPAIGN_ID, aSheetSummary({ myAccess: 'edit' }));

function rows() {
  return within(screen.getByRole('region', { name: 'Characters' })).getAllByRole('listitem');
}

/** The panel with its create form, as the container renders it. */
function renderWithForm(props: Partial<CharactersPanelProps> = {}) {
  return renderInForm(
    () => (
      <MemoryRouter>
        <CharactersPanel {...base} {...props} />
      </MemoryRouter>
    ),
    { schema: CreateSheetRequestSchema, defaultValues: { heroName: '' } },
  );
}

describe('CharactersPanel', () => {
  it('shows a placeholder while loading', () => {
    const { container } = renderUi(<CharactersPanel {...base} isLoading rows={[]} />);

    expect(screen.getByText('Loading…')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'New character' })).not.toBeInTheDocument();
    expect(container).toMatchSnapshot();
  });

  it('shows an error with a retry', async () => {
    const onRetry = vi.fn();
    renderUi(
      <CharactersPanel {...base} rows={[]} errorMessageId="error.INTERNAL" onRetry={onRetry} />,
    );

    expect(screen.getByRole('alert')).toHaveTextContent('Something went wrong');
    await userEvent.click(screen.getByRole('button', { name: 'Try again' }));
    expect(onRetry).toHaveBeenCalled();
  });

  it('character-sheets › GM sees the table’s characters', () => {
    const { container } = renderUi(<CharactersPanel {...base} />);

    expect(screen.getByRole('button', { name: 'New character' })).toBeInTheDocument();
    const [rocket, strateg, shadow, flame] = rows() as [
      HTMLElement,
      HTMLElement,
      HTMLElement,
      HTMLElement,
    ];
    expect(within(rocket).getByRole('link', { name: 'Rocket Girl' })).toHaveAttribute(
      'href',
      `/campaigns/${CAMPAIGN_ID}/sheets/9a1b2c3d-4e5f-4a6b-8c7d-9e0f1a2b3c02`,
    );
    expect(rocket).toHaveTextContent('Rookie');
    expect(rocket).toHaveTextContent('Power reserve 1');
    expect(within(rocket).getAllByRole('definition')).toHaveLength(4);
    expect(strateg).toHaveTextContent('ТактикFormer member');
    expect(shadow).toHaveTextContent('Unassigned');
    expect(flame).toHaveTextContent('Archived');
    expect(flame).toHaveTextContent('Power reserve 5');
    expect(within(flame).getByRole('link', { name: 'Полум’я' })).toHaveAttribute('lang', 'uk');
    expect(screen.getAllByRole('button', { name: /^Actions for / })).toHaveLength(4);
    expect(container).toMatchSnapshot();
  });

  it('character-sheets › Stats follow the hero name', () => {
    const sketch = toSheetRow(CAMPAIGN_ID, aSheetSummary({ heroName: 'Sketch' }));
    renderUi(<CharactersPanel {...base} rows={[sketch]} />);

    const [row] = rows() as [HTMLElement];
    const names = within(row)
      .getAllByRole('term')
      .map((term) => term.textContent);
    const values = within(row)
      .getAllByRole('definition')
      .map((value) => value.textContent);
    expect(names).toEqual(['Brawler', 'Stuntman', 'Tactician', 'Symbol']);
    expect(values).toEqual(['+1', '+4', '+2', '−1']);
    expect(within(row).getByText('Power reserve 2')).toBeInTheDocument();
    // Right after the name: before the assignee, in this order.
    expect(row.textContent).toMatch(/^Sketch.*Brawler.*Symbol−1.*Power reserve 2.*Чемпіон Сили/);
  });

  it('shows the GM how to start when there are no characters', () => {
    const { container } = renderUi(<CharactersPanel {...base} rows={[]} />);

    expect(screen.getByText(/No characters yet/)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'New character' })).toBeInTheDocument();
    expect(container).toMatchSnapshot();
  });

  it('shows a player their sheet, with no menu and no create button', () => {
    const { container } = renderUi(
      <CharactersPanel {...base} isGm={false} rows={[playerRow]} canCreate={false} />,
    );

    expect(rows()).toHaveLength(1);
    expect(screen.getByRole('link', { name: 'Чемпіон' })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /Actions for/ })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Create my character' })).not.toBeInTheDocument();
    expect(container).toMatchSnapshot();
  });

  it('offers a player without a character "Create my character"', async () => {
    const onOpenChange = vi.fn();
    const { container } = renderUi(
      <CharactersPanel
        {...base}
        isGm={false}
        rows={[]}
        canCreate
        create={{ ...base.create, onOpenChange }}
      />,
    );

    expect(
      screen.getByText('You don’t have a character in this campaign yet.'),
    ).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Create my character' }));
    expect(onOpenChange).toHaveBeenCalledWith(true);
    expect(container).toMatchSnapshot();
  });

  it('character-sheets › Player without a character creates one (name form, server error shown)', async () => {
    const onSubmit = vi.fn();
    renderWithForm({
      isGm: false,
      rows: [],
      create: {
        ...base.create,
        open: true,
        onSubmit,
        formErrorId: 'error.ACTIVE_SHEET_EXISTS',
      },
    });

    const dialog = await screen.findByRole('dialog', { name: 'Create my character' });
    expect(within(dialog).getByRole('alert')).toHaveTextContent('already has an active character');
    await userEvent.type(within(dialog).getByLabelText('Hero name'), 'Чемпіон');
    await userEvent.click(within(dialog).getByRole('button', { name: 'Create character' }));
    expect(onSubmit).toHaveBeenCalled();
  });

  it('character-sheets › GM hands a sheet to a player', async () => {
    const onAssign = vi.fn();
    renderUi(<CharactersPanel {...base} onAssign={onAssign} />);

    await userEvent.click(screen.getByRole('button', { name: 'Actions for Тінь' }));
    await userEvent.click(await screen.findByRole('menuitem', { name: 'Assign to a player' }));
    const dialog = await screen.findByRole('dialog', { name: 'Who plays Тінь?' });
    await userEvent.click(within(dialog).getByRole('button', { name: 'Rookie' }));

    expect(onAssign).toHaveBeenCalledWith('9a1b2c3d-4e5f-4a6b-8c7d-9e0f1a2b3c01', ROOKIE_ID);
  });

  it('marks the current player when reassigning, and unassigns from the menu', async () => {
    const onAssign = vi.fn();
    renderUi(<CharactersPanel {...base} onAssign={onAssign} />);

    await userEvent.click(screen.getByRole('button', { name: 'Actions for Rocket Girl' }));
    await userEvent.click(await screen.findByRole('menuitem', { name: 'Assign to a player' }));
    const dialog = await screen.findByRole('dialog');
    expect(within(dialog).getByRole('button', { name: 'Rookie' })).toHaveAttribute(
      'aria-current',
      'true',
    );
    await userEvent.click(within(dialog).getByRole('button', { name: 'Cancel' }));

    await userEvent.click(screen.getByRole('button', { name: 'Actions for Rocket Girl' }));
    await userEvent.click(await screen.findByRole('menuitem', { name: 'Unassign' }));
    expect(onAssign).toHaveBeenCalledWith('9a1b2c3d-4e5f-4a6b-8c7d-9e0f1a2b3c02', null);
  });

  it('archives, restores, and deletes only after confirming', async () => {
    const onSetStatus = vi.fn();
    const onDelete = vi.fn();
    renderUi(<CharactersPanel {...base} onSetStatus={onSetStatus} onDelete={onDelete} />);

    await userEvent.click(screen.getByRole('button', { name: 'Actions for Rocket Girl' }));
    expect(screen.queryByRole('menuitem', { name: 'Restore' })).not.toBeInTheDocument();
    await userEvent.click(await screen.findByRole('menuitem', { name: 'Archive' }));
    expect(onSetStatus).toHaveBeenCalledWith('9a1b2c3d-4e5f-4a6b-8c7d-9e0f1a2b3c02', 'archived');

    await userEvent.click(screen.getByRole('button', { name: 'Actions for Полум’я' }));
    await userEvent.click(await screen.findByRole('menuitem', { name: 'Restore' }));
    expect(onSetStatus).toHaveBeenCalledWith('9a1b2c3d-4e5f-4a6b-8c7d-9e0f1a2b3c04', 'active');

    await userEvent.click(screen.getByRole('button', { name: 'Actions for Тінь' }));
    await userEvent.click(await screen.findByRole('menuitem', { name: 'Delete' }));
    const confirm = await screen.findByRole('dialog', { name: 'Delete Тінь?' });
    expect(onDelete).not.toHaveBeenCalled();
    await userEvent.click(within(confirm).getByRole('button', { name: 'Delete character' }));
    expect(onDelete).toHaveBeenCalledWith('9a1b2c3d-4e5f-4a6b-8c7d-9e0f1a2b3c01');
  });

  it('says so when the campaign has no players to hand a sheet to', async () => {
    renderUi(<CharactersPanel {...base} players={[]} />);

    await userEvent.click(screen.getByRole('button', { name: 'Actions for Тінь' }));
    await userEvent.click(await screen.findByRole('menuitem', { name: 'Assign to a player' }));

    expect(await screen.findByText(/No players in this campaign yet/)).toBeInTheDocument();
  });
});
