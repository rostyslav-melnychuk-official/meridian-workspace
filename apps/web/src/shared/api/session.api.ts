import { MeResponseSchema, type MeResponse } from '@meridian/api-schemas';
import { isApiError } from './api-error';
import { apiRequest } from './client';
import { apiRoutes } from './routes';

/** `GET /api/me`: the signed-in user, or `null` when signed out (401 is an answer, not an error). */
export async function getSession(signal?: AbortSignal): Promise<MeResponse | null> {
  try {
    return await apiRequest(apiRoutes.me(), { schema: MeResponseSchema, signal });
  } catch (error) {
    if (isApiError(error) && error.status === 401) return null;
    throw error;
  }
}
