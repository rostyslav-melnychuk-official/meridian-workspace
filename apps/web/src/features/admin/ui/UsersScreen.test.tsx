import { screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { aUserSummary } from '../../../test/fixtures';
import { renderUi } from '../../../test/render';
import { toUserRow } from '../lib/users';
import { UsersScreen, type UsersScreenProps } from './UsersScreen';

const admin = toUserRow(
  aUserSummary({
    id: '0b9e3a51-6a9b-4c55-9d2a-8f7f3e0c1a11',
    displayName: 'Чемпіон Сили',
    email: 'champion@example.com',
    permissions: ['identity.permission.manage', 'character.sheet.create'],
  }),
);
const player = toUserRow(aUserSummary({ permissions: ['character.sheet.update'] }));

const base: UsersScreenProps = {
  isLoading: false,
  errorMessageId: null,
  users: [admin, player],
  onRetry: vi.fn(),
  onToggle: vi.fn(),
};

function rowOf(name: string) {
  return screen.getByRole('row', { name: new RegExp(name) });
}

async function openPermissionsOf(name: string) {
  await userEvent.click(screen.getByRole('button', { name: `Permissions of ${name}` }));
  return screen.findByRole('menu');
}

describe('UsersScreen', () => {
  it('shows a placeholder while loading', () => {
    const { container } = renderUi(<UsersScreen {...base} isLoading users={[]} />);

    expect(screen.getByText('Loading…')).toBeInTheDocument();
    expect(container).toMatchSnapshot();
  });

  it('lists users in a table with the permissions they hold', () => {
    const { container } = renderUi(<UsersScreen {...base} />);

    const table = screen.getByRole('table', { name: 'Users and their permissions' });
    expect(
      within(table)
        .getAllByRole('columnheader')
        .map((h) => h.textContent),
    ).toEqual(['User', 'Email', 'Permissions', 'Change']);
    const row = rowOf('Тактик');
    expect(row).toHaveTextContent('tactician@example.com');
    expect(row).toHaveTextContent('Edit any sheet, assigned or not');
    expect(row).not.toHaveTextContent('Create character sheets');
    expect(container).toMatchSnapshot();
  });

  it('says None for a user without permissions', () => {
    renderUi(<UsersScreen {...base} users={[toUserRow(aUserSummary())]} />);

    expect(rowOf('Тактик')).toHaveTextContent('None');
  });

  it('access-control › Admin grants a permission on the Users screen', async () => {
    const onToggle = vi.fn();
    renderUi(<UsersScreen {...base} onToggle={onToggle} />);

    const menu = await openPermissionsOf('Тактик');
    const items = within(menu).getAllByRole('menuitemcheckbox');
    expect(items.map((i) => [i.textContent, i.getAttribute('aria-checked')])).toEqual([
      ['Create campaigns, becoming their GM', 'false'],
      ['Create character sheets', 'false'],
      ['Assign sheets to players and unassign them', 'false'],
      ['Edit any sheet, assigned or not', 'true'],
      ['Delete sheets', 'false'],
      ['Read the change history of any sheet', 'false'],
    ]);
    await userEvent.click(
      within(menu).getByRole('menuitemcheckbox', { name: 'Create character sheets' }),
    );

    expect(onToggle).toHaveBeenCalledWith({
      userId: player.id,
      permission: 'character.sheet.create',
      granted: true,
    });
    // The menu stays open for the next tick.
    expect(screen.getByRole('menu')).toBeInTheDocument();
  });

  it('access-control › Admin is marked on the Users screen', async () => {
    renderUi(<UsersScreen {...base} />);

    expect(rowOf('Чемпіон Сили')).toHaveTextContent('Admin');
    expect(rowOf('Тактик')).not.toHaveTextContent('Admin');
    expect(screen.getByText(/ADMIN_EMAIL/)).toBeInTheDocument();
    const menu = await openPermissionsOf('Чемпіон Сили');
    expect(
      within(menu).queryByRole('menuitemcheckbox', { name: /manage/i }),
    ).not.toBeInTheDocument();
  });

  it('offers a retry when the list fails, and says when nobody has signed in', async () => {
    const onRetry = vi.fn();
    const { rerender } = renderUi(
      <UsersScreen
        {...base}
        users={[]}
        errorMessageId="error.SERVICE_UNAVAILABLE"
        onRetry={onRetry}
      />,
    );
    expect(screen.getByRole('alert')).toHaveTextContent('The server is busy');
    await userEvent.click(screen.getByRole('button', { name: 'Try again' }));
    expect(onRetry).toHaveBeenCalledOnce();

    rerender(<UsersScreen {...base} users={[]} />);
    expect(screen.getByText('Nobody has signed in yet.')).toBeInTheDocument();
  });
});
