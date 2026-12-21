import type { RouteObject } from 'react-router';

/** Campaign screens; all need sign-in, so the router puts them behind `<RequireSession>`. */
export const campaignRoutes: RouteObject[] = [
  { path: 'campaigns', lazy: () => import('./CampaignsPage') },
  { path: 'campaigns/:campaignId', lazy: () => import('./CampaignPage') },
  { path: 'join/:code', lazy: () => import('./JoinPage') },
];
