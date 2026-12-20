import { AccountDetailsContainer } from './containers/AccountDetailsContainer';

/** `/account`: the signed-in user's details. Behind `<RequireSession>`. */
export function AccountPage() {
  return <AccountDetailsContainer />;
}

export { AccountPage as Component };
