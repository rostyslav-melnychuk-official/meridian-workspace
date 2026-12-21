import { createBrowserRouter, type RouteObject } from 'react-router';
import { adminRoutes } from '../features/admin/routes';
import { accountRoutes, authRoutes } from '../features/auth/routes';
import { campaignRoutes } from '../features/campaigns/routes';
import { homeRoutes } from '../features/home/routes';
import { sheetRoutes } from '../features/sheets/routes';
import { NotFoundPage } from './NotFoundPage';
import { RequirePermission } from './RequirePermission';
import { RequireSession } from './RequireSession';
import { RootLayout } from './RootLayout';
import { RouteErrorPage } from './RouteErrorPage';
import { RouteLoading } from './RouteLoading';

/** Every screen, lazy per feature (frontend-architecture §6). */
export const routes: RouteObject[] = [
  {
    element: <RootLayout />,
    errorElement: <RouteErrorPage />,
    hydrateFallbackElement: <RouteLoading />,
    children: [
      ...homeRoutes,
      ...authRoutes,
      // Everything that needs sign-in (frontend-architecture §6).
      {
        element: <RequireSession />,
        children: [...accountRoutes, ...campaignRoutes, ...sheetRoutes],
      },
      // Everything that needs a permission (ADR-019).
      {
        element: <RequirePermission permission="identity.permission.manage" />,
        children: [...adminRoutes],
      },
      { path: '*', element: <NotFoundPage /> },
    ],
  },
];

export function createAppRouter() {
  return createBrowserRouter(routes);
}
