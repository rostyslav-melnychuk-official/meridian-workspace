import { UserListResponseSchema, type UserListResponse } from '@meridian/api-schemas';
import type { Permission } from '@meridian/permissions';
import { apiRequest, apiRoutes } from '../../../shared/api';

/** `GET /api/users`: every user with their permissions. */
export function listUsers(signal?: AbortSignal): Promise<UserListResponse> {
  return apiRequest(apiRoutes.users(), { schema: UserListResponseSchema, signal });
}

/** `PUT /api/users/{userId}/permissions/{permission}`. Idempotent. */
export function grantPermission(userId: string, permission: Permission): Promise<void> {
  return apiRequest(apiRoutes.userPermission(userId, permission), { method: 'PUT' });
}

/** `DELETE /api/users/{userId}/permissions/{permission}`. Idempotent. */
export function revokePermission(userId: string, permission: Permission): Promise<void> {
  return apiRequest(apiRoutes.userPermission(userId, permission), { method: 'DELETE' });
}
