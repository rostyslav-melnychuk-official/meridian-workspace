import { apiRequest, apiRoutes } from '../../../shared/api';

/** `POST /api/auth/logout`: ends the session and clears the cookie. 204, even when signed out. */
export const signOut = () => apiRequest(apiRoutes.logout(), { method: 'POST' });
