import { CampaignScreenContainer } from './containers/CampaignScreenContainer';

/** `/campaigns/:campaignId`: one campaign and its members. Behind `<RequireSession>`. */
export function CampaignPage() {
  return <CampaignScreenContainer />;
}

export { CampaignPage as Component };
