import { screen } from '@testing-library/react';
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

describe('UsersScreen', () => {
  it('shows a placeholder while loading', () => {
    const { container } = renderUi(<UsersScreen {...base} isLoading users={[]} />);

    expect(screen.getByText('Loading…')).toBeInTheDocument();
    expect(container).toMatchSnapshot();
  });

  it('lists users with a checkbox per permission', () => {
    const { container } = renderUi(<UsersScreen {...base} />);

    const card = screen.getByRole('article', { name: 'Тактик' });
    expect(card).toHaveTextContent('tactician@example.com');
    expect(
      screen.getAllByRole('checkbox', { name: 'Edit any sheet, assigned or not' })[1],
    ).toBeChecked();
    expect(container).toMatchSnapshot();
  });

  it('access-control › Admin grants a permission on the Users screen', async () => {
    const onToggle = vi.fn();
    renderUi(<UsersScreen {...base} onToggle={onToggle} />);

    const boxes = screen.getAllByRole('checkbox', { name: 'Create character sheets' });
    await userEvent.click(boxes[1] as HTMLElement);

    expect(onToggle).toHaveBeenCalledWith({
      userId: player.id,
      permission: 'character.sheet.create',
      granted: true,
    });
  });

  it('access-control › Admin is marked on the Users screen', () => {
    renderUi(<UsersScreen {...base} />);

    const adminCard = screen.getByRole('article', { name: 'Чемпіон Сили' });
    expect(adminCard).toHaveTextContent('Admin');
    expect(screen.getByRole('article', { name: 'Тактик' })).not.toHaveTextContent('Admin');
    expect(screen.queryByRole('checkbox', { name: /manage/i })).not.toBeInTheDocument();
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
