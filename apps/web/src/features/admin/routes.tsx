import type { RouteObject } from 'react-router';

/** Screens for holders of `identity.permission.manage`: the router puts them behind it. */
export const adminRoutes: RouteObject[] = [
  { path: 'admin/users', lazy: () => import('./UsersPage') },
];
