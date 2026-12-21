import { JoinScreenContainer } from './containers/JoinScreenContainer';

/** `/join/:code`: an invite link. Behind `<RequireSession>`. */
export function JoinPage() {
  return <JoinScreenContainer />;
}

export { JoinPage as Component };
