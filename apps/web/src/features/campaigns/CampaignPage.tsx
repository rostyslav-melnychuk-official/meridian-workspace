import { CharactersPanelContainer } from '../sheets/containers/CharactersPanelContainer';
import { CampaignScreenContainer } from './containers/CampaignScreenContainer';

/**
 * `/campaigns/:campaignId`: one campaign, its characters and its members. Behind
 * `<RequireSession>`. The page lays out the sheets feature's panel inside the campaign screen
 * (frontend-architecture §2: pages may place another feature's container).
 */
export function CampaignPage() {
  return <CampaignScreenContainer charactersPanel={<CharactersPanelContainer />} />;
}

export { CampaignPage as Component };
