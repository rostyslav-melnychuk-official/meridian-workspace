import type { RouteObject } from 'react-router';

/** Screens anyone can open. */
export const authRoutes: RouteObject[] = [{ path: 'sign-in', lazy: () => import('./SignInPage') }];

/** Screens that need sign-in: the router puts them under `<RequireSession>`. */
export const accountRoutes: RouteObject[] = [
  { path: 'account', lazy: () => import('./AccountPage') },
];
