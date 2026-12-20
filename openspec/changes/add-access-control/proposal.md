# Proposal

## Why

Anyone with a Google account can sign in (`authentication` spec), so being signed in can't mean being trusted. Before any character sheet exists, Meridian needs to know who may do what: who the admins are, which powers a user holds, and how every service learns that on each request. ADR-019 decides the model (namespaced permissions, admins from config, relationships checked by the owning service). This change builds it, so the character change only has to check `actor.can('character.sheet.create')`.

## What Changes

Phase 1 (character management). Services: `identity`, `gateway`, `web`, plus the new `packages/permissions`, `packages/service-kit`, `apps/e2e` and the dev compose stack.

- **Permission catalogue.** New package `@meridian/permissions`: each permission's name (`<domain>.<resource>.<action>`), a one-line description and its enforcing domain; a `Permission` type so a misspelt name fails to compile. It starts with the phase-1 permissions: `character.sheet.create`, `character.sheet.assign`, `character.sheet.update`, `character.sheet.delete`, `activity.history.read`. They are declared and grantable now, and enforced by `character` and `activity` when those services arrive.
- **Admins from configuration.** `identity` reads `ADMIN_EMAILS`. A user whose verified email is listed is an admin and holds every permission. Admin status is checked again each time a session is validated, so removing an email takes effect within about 30 s.
- **Grants.** `identity` stores direct user → permission grants (`user_permission`, with who granted it and when). Only admins can list users and grant or revoke. Being an admin is not a permission, so nobody can grant themselves more. With no grants, a user has no permissions.
- **Effective permissions travel with the session.** `ValidateSession` returns the user's effective permissions and admin status. The gateway caches them with the session, exposes them in `GET /api/me`, and forwards `x-user-id` / `x-user-permissions` as gRPC metadata. `service-kit` gains the `Actor` (`can(permission)`) and `actorFromMetadata`, plus the `PERMISSION_REQUIRED` error, for services to use. The gateway gains an optional early `@RequirePermission`.
- **Users screen.** An admin-only `/admin/users` page in the web app lists users and lets an admin grant or revoke each permission. It is reached from the account menu (shown to admins only). The Account page shows the signed-in user's own permissions. Route wrappers `<RequirePermission>` and `<RequireAdmin>`, with a "not allowed" screen.
- **Test users.** The e2e and dev compose stacks set `ADMIN_EMAILS` to the fake provider's `admin` user; `apps/e2e` gains `admin` and `gm` fixtures (`gm` is granted the four `character.sheet.*` permissions by `admin` through the public API).
- **ADR and skill updates.** ADR-019 records the `ADMIN_REQUIRED` code and that the web app learns admin status from `GET /api/me`; `frontend-architecture` mentions `<RequireAdmin>`.

### Out of scope

- **Enforcing the `character.*` and `activity.*` permissions.** No service owns sheets or history yet. Each check arrives with its service.
- **Roles or bundles** ("GM" as a named set of permissions). ADR-019 allows them later, in `identity` only.
- **Scoped grants and campaigns** (ADR-019 "Later", open question 12).
- **Kafka events from `identity`** (`identity.user.v1`, `UserPermissionsChanged`). They arrive with their first consumer (`activity`), which backfills existing users and grants.
- **Revoking sessions, banning or deleting users**, editing profiles, and making someone an admin in the app.
- **Paging or searching the users list** (the campaign has tens of users).

## Capabilities

### New Capabilities
- `access-control`: the permission catalogue, admins from configuration, grants and revokes by admins, effective permissions on every request, permission checks by the owning service, and the admin users screen.

### Modified Capabilities

None. `authentication`'s "Current user" requirement stays as it is; the added fields of `GET /api/me` are specified in `access-control`.

## Impact

- **packages/permissions (new):** catalogue, `Permission` type, `isPermission()`; no runtime dependencies.
- **proto:** `meridian.identity.v1` (additive, `buf breaking` passes): `User` gains `permissions` and `is_admin`; new `ListUsers`, `GrantPermission`, `RevokePermission`, which require the caller's `x-user-id`.
- **identity:** `user_permission` table and migration; `AdminEmails` and effective-permission rules in the `users` domain; `PermissionGrantRepository` port with in-memory and Prisma adapters; three new use cases; `ValidateSession` returns effective permissions; env `ADMIN_EMAILS`.
- **service-kit:** `Actor`, `actorFromMetadata`, `actorMetadata`, `PermissionRequiredError`; depends on `@meridian/permissions`.
- **gateway:** `Actor` gains permissions; session cache holds them and drops a user's entries after a grant or revoke on this instance; `@RequirePermission` guard; routes `GET /api/users`, `PUT` / `DELETE /api/users/{userId}/permissions/{permission}`; `GET /api/me` gains `permissions` and `isAdmin`.
- **api-schemas:** `MeResponse` fields, `UserSummary`, `UserListResponse`, error codes `ADMIN_REQUIRED`, `PERMISSION_REQUIRED`, `UNKNOWN_PERMISSION`, `USER_NOT_FOUND`.
- **web:** `features/admin` (users screen), `<RequirePermission>`, `<RequireAdmin>`, "not allowed" screen, account menu link, permissions on the Account page; message IDs; MSW handlers.
- **ui (`@meridian/ui`):** no new component expected (the screen uses `Checkbox`, `Avatar`, `Badge`, `Panel`); a story is added for any variant the screen needs.
- **e2e:** `admin` and `gm` fixtures, `tests/access-control/`; compose `ADMIN_EMAILS`.
- **docs:** ADR-019 notes, `frontend-architecture` skill; `docs/env.md` and `.env.example` regenerated.
- **New dependencies:** none.
