# Proposal

## Why

Anyone with a Google account can sign in (`authentication` spec), so being signed in can't mean being trusted. Before any character sheet exists, Meridian needs to know who may do what: who the admins are, which powers a user holds, and how every service learns that on each request. ADR-019 decides the model (namespaced permissions, admins from config, relationships checked by the owning service). This change builds it, so the character change only has to check `actor.can('character.sheet.create')`.

## What Changes

Phase 1 (character management). Services: `identity`, `gateway`, `web`, plus the new `packages/permissions`, `packages/service-kit`, `apps/e2e` and the dev compose stack.

- **Permission catalogue.** New package `@meridian/permissions`: each permission's name (`<domain>.<resource>.<action>`), a one-line description, its enforcing domain and whether it can be granted in the app; a `Permission` type so a misspelt name fails to compile. It starts with `identity.permission.manage` (list users, grant and revoke; not grantable) and the phase-1 permissions `character.sheet.create`, `character.sheet.assign`, `character.sheet.update`, `character.sheet.delete`, `activity.history.read`. These are declared and grantable now, and enforced by `character` and `activity` when those services arrive.
- **Access is only a list of permissions.** There is no admin flag or role anywhere. `identity` stores direct user → permission grants (`user_permission`, with who granted it and when). With no grants, a user has no permissions.
- **The admin from `ADMIN_EMAIL`.** One optional email in `identity`'s env. When that user signs in (including the first sign-in, which creates the account) and when `identity` starts, they are given every catalogue permission they lack, as stored grants. Startup also removes `identity.permission.manage` from everyone else. So on an empty production database the GM sets the env, deploys and signs in once. No request ever compares emails.
- **Granting in the app.** Users holding `identity.permission.manage` list users and grant or revoke grantable permissions; `identity` checks that against its own data. `identity.permission.manage` itself can't be granted or revoked in the app, so nobody can make themselves admin.
- **Permissions travel with the session.** `ValidateSession` returns the user's stored permissions. The gateway caches them with the session, exposes them in `GET /api/me`, and forwards `x-user-id` / `x-user-permissions` as gRPC metadata. `service-kit` gains the `Actor` (`can(permission)`) and `actorFromMetadata`, plus the `PERMISSION_REQUIRED` error, for services to use. The gateway gains an optional early `@RequirePermission`.
- **Users screen.** A `/admin/users` page in the web app, for holders of `identity.permission.manage`, lists users in a table and lets them grant or revoke each grantable permission from a per-row permissions menu. It is reached from the account menu (shown only to them). The Account page shows the signed-in user's own permissions. Route wrapper `<RequirePermission>`, with a "not allowed" screen.
- **Test users.** The e2e and dev compose stacks set `ADMIN_EMAIL` to the fake provider's `admin` user; `apps/e2e` gains `admin` and `gm` fixtures (`gm` is granted the four `character.sheet.*` permissions by `admin` through the public API).
- **ADR and skill updates.** ADR-019 changes from `ADMIN_EMAILS` with an implicit "admin holds everything" and user management outside permissions, to one `ADMIN_EMAIL` whose permissions are stored by admin setup, and the non-grantable `identity.permission.manage`. `CLAUDE.md` and the skills that mention admins follow.

### Out of scope

- **Enforcing the `character.*` and `activity.*` permissions.** No service owns sheets or history yet. Each check arrives with its service.
- **Roles or bundles** ("GM" as a named set of permissions). ADR-019 allows them later, in `identity` only.
- **Scoped grants and campaigns** (ADR-019 "Later", open question 12).
- **Kafka events from `identity`** (`identity.user.v1`, `UserPermissionsChanged`). They arrive with their first consumer (`activity`), which backfills existing users and grants.
- **Several admins**, revoking sessions, banning or deleting users, editing profiles, and making someone an admin in the app.
- **Paging or searching the users list** (the campaign has tens of users).

## Capabilities

### New Capabilities
- `access-control`: the permission catalogue, the admin from configuration, grants and revokes, permissions on every request, permission checks by the owning service, and the Users screen.

### Modified Capabilities

None. `authentication`'s "Current user" requirement stays as it is; the added fields of `GET /api/me` are specified in `access-control`.

## Impact

- **packages/permissions (new):** catalogue, `Permission` type, `isPermission()`; no runtime dependencies.
- **proto:** `meridian.identity.v1` (additive, `buf breaking` passes): `User` gains `permissions`; new `ListUsers`, `GrantPermission`, `RevokePermission`, which require the caller's `x-user-id`.
- **identity:** `user_permission` table and migration; `AdminEmail` and admin setup in the `users` domain, run on sign-in and at startup; `PermissionGrantRepository` port with in-memory and Prisma adapters; three new use cases; `ValidateSession` returns stored permissions; env `ADMIN_EMAIL`.
- **service-kit:** `Actor`, `actorFromMetadata`, `actorMetadata`, `PermissionRequiredError`; depends on `@meridian/permissions`.
- **gateway:** `Actor` gains permissions; session cache holds them and drops a user's entries after a grant or revoke on this instance; `@RequirePermission` guard; routes `GET /api/users`, `PUT` / `DELETE /api/users/{userId}/permissions/{permission}`; `GET /api/me` gains `permissions`.
- **api-schemas:** `MeResponse` fields, `UserSummary`, `UserListResponse`, error codes `PERMISSION_REQUIRED`, `PERMISSION_NOT_GRANTABLE`, `UNKNOWN_PERMISSION`, `USER_NOT_FOUND`.
- **web:** `features/admin` (users screen), `<RequirePermission>`, "not allowed" screen, account menu link, permissions on the Account page; message IDs; MSW handlers.
- **ui (`@meridian/ui`):** new `Table` and `DropdownMenuCheckboxItem` components with stories, for the Users screen's table and permissions menu.
- **e2e:** `admin` and `gm` fixtures, `tests/access-control/`; compose `ADMIN_EMAIL`.
- **docs:** ADR-019, `CLAUDE.md`, the skills that mention admins; `docs/env.md` and `.env.example` regenerated.
- **New dependencies:** none.
