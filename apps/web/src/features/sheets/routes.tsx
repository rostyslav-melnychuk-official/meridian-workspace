import type { RouteObject } from 'react-router';

/** Sheet screens; they need sign-in, so the router puts them behind `<RequireSession>`. */
export const sheetRoutes: RouteObject[] = [
  { path: 'campaigns/:campaignId/sheets/:sheetId', lazy: () => import('./SheetPage') },
];
