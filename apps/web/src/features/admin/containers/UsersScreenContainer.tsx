import { useUsersScreen } from '../hooks/useUsersScreen';
import { UsersScreen } from '../ui/UsersScreen';

export function UsersScreenContainer() {
  return <UsersScreen {...useUsersScreen()} />;
}
