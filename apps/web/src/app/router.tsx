import { createBrowserRouter, type RouteObject } from 'react-router';
import { accountRoutes, authRoutes } from '../features/auth/routes';
import { homeRoutes } from '../features/home/routes';
import { NotFoundPage } from './NotFoundPage';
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
      { element: <RequireSession />, children: [...accountRoutes] },
      { path: '*', element: <NotFoundPage /> },
    ],
  },
];

export function createAppRouter() {
  return createBrowserRouter(routes);
}
