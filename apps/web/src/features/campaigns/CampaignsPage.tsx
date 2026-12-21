import { CampaignsScreenContainer } from './containers/CampaignsScreenContainer';

/** `/campaigns`: the signed-in user's campaigns. Behind `<RequireSession>`. */
export function CampaignsPage() {
  return <CampaignsScreenContainer />;
}

export { CampaignsPage as Component };
