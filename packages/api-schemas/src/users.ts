import { z } from 'zod';

/**
 * One user on the Users screen (`GET /api/users`, access-control spec). Only holders of
 * `identity.permission.manage` can list users.
 */
export const UserSummarySchema = z
  .object({
    id: z.uuid(),
    displayName: z.string(),
    email: z.email(),
    avatarUrl: z.url().optional(),
    /** Permission names, as in `MeResponse.permissions`. */
    permissions: z.array(z.string()),
    lastSignedInAt: z.iso.datetime(),
  })
  .meta({ id: 'UserSummary' });

export type UserSummary = z.infer<typeof UserSummarySchema>;

/** `GET /api/users`: every user, by display name. */
export const UserListResponseSchema = z
  .object({ users: z.array(UserSummarySchema) })
  .meta({ id: 'UserList' });

export type UserListResponse = z.infer<typeof UserListResponseSchema>;

/** `PUT` / `DELETE /api/users/{userId}/permissions/{permission}`: path parameters. */
export const UserPermissionParamsSchema = z.object({
  userId: z.uuid(),
  permission: z.string().min(1).max(100),
});

export type UserPermissionParams = z.infer<typeof UserPermissionParamsSchema>;

/** Problem `code`s of access control (ADR-019). */
export const AccessErrorCodeSchema = z.enum([
  /** 403: the caller lacks the permission named in `detail`. */
  'PERMISSION_REQUIRED',
  /** 400: the permission can't be granted or revoked in the app (only `ADMIN_EMAIL` gives it). */
  'PERMISSION_NOT_GRANTABLE',
  /** 400: the name isn't in the permission catalogue. */
  'UNKNOWN_PERMISSION',
  /** 404: no user has that id. */
  'USER_NOT_FOUND',
]);

export type AccessErrorCode = z.infer<typeof AccessErrorCodeSchema>;
