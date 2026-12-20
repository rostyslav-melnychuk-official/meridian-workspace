import { UsersScreenContainer } from './containers/UsersScreenContainer';

/** `/admin/users`: users and their permissions. Behind `<RequirePermission>`. */
export function UsersPage() {
  return <UsersScreenContainer />;
}

export { UsersPage as Component };
