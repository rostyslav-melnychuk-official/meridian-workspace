# Design

## Context

`add-google-sign-in` is merged: `identity` owns `user`, `session` and `sign_in_attempt`; `ValidateSession` returns the user's profile; the gateway's global `SessionGuard` caches validated sessions for 30 s (keyed by token hash) and attaches an `Actor` of `{ userId }`; `GET /api/me` returns the profile; the web app has `useSession`, `<RequireSession>`, the account menu and the Account page. Nothing knows about permissions yet, and no service other than `identity` exists.

ADR-019 decides the model. The skills already assume its pieces: `backend-architecture` §5 (`Actor` with `can()`, relationship then permission, `PERMISSION_REQUIRED`), `backend-grpc-endpoint` (`actorFromMetadata`), `backend-gateway-endpoint` (`x-user-permissions`, `@RequirePermission`), `frontend-architecture` (`<RequirePermission>`) and `e2e-testing` (`admin` and `gm` test users). This change builds them, and changes how the admin is modelled (Decision 3). Requirements are in `specs/access-control/spec.md`.

## Goals / Non-Goals

**Goals:**
- A service that arrives later (first `character`) checks `actor.can('character.sheet.create')` in a use case and gets the right answer with no further plumbing.
- Access is only ever a list of permissions: no admin flag, role or email check at request time, in any service, the gateway or the web app.
- The GM deploys to an empty production database with `ADMIN_EMAIL` set, signs in once, and can grant permissions from a phone. No redeploy and no shell command.

**Non-Goals:**
- Enforcing `character.*` / `activity.*` (their services don't exist yet).
- Roles, scoped grants, several admins, Kafka events from `identity` (see proposal, out of scope).
- Cross-instance cache invalidation (one gateway instance today; the 30 s bound covers more).

## Decisions

### 1. Catalogue: `packages/permissions`

```ts
export const PERMISSIONS = {
  'identity.permission.manage': {
    domain: 'identity', grantable: false,
    description: "Manage users' permissions",
  },
  'character.sheet.create': {
    domain: 'character', grantable: true,
    description: 'Create character sheets',
  },
  // … the rest of the phase-1 permissions from the spec
} as const satisfies Record<string, PermissionInfo>;
export type Permission = keyof typeof PERMISSIONS;
export const ALL_PERMISSIONS: readonly Permission[];
export function isPermission(name: string): name is Permission;
export function isGrantable(p: Permission): boolean;
```

Plain TS with no runtime dependencies, built like `api-schemas` (ESM, used by Node services and Vite). A unit test checks every name against `^[a-z]+(-[a-z]+)*(\.[a-z]+(-[a-z]+)*){2}$` and that `domain` equals the first segment. Descriptions are English data for admins. They are not message IDs: the UI shows them as written, the same way it shows vault content.

**Declared before enforced:** the `character.*` and `activity.*` permissions are added now, while ADR-019 says "added by the specs that need them". That keeps to its rule: this change is the spec that needs them, because the Users screen and the `gm` fixture grant them. `character` and `activity` enforce them when they arrive. Granting one before its service exists is harmless.

On the wire (gRPC, REST, metadata), a permission is its plain string. Every reader filters unknown names with `isPermission` instead of failing. Then an SPA tab left open across a deploy, or a grant whose permission was later deprecated, doesn't break `/api/me` or make a service throw.

### 2. Data and ownership (all owned by `identity`)

| Table | Columns | Notes |
|---|---|---|
| `user_permission` | `user_id` → `user` (cascade), `permission` text, `granted_by` uuid null → `user` (set null), `granted_at` timestamptz, `created_at`/`updated_at` | Primary key (`user_id`, `permission`). `granted_by` null means granted by the system (admin setup, Decision 3). No foreign key to the catalogue (it is code); `identity` refuses names outside it. |

Permissions are the only access data. There is no admin column or flag.

### 3. The admin: stored grants from `ADMIN_EMAIL` (deviates from ADR-019)

ADR-019 has `ADMIN_EMAILS` (several), an admin who "implicitly holds every permission" (decided on each session validation), and user management that is "not itself a permission". This change instead:

- **`ADMIN_EMAIL`**: one optional email. It is compared case-insensitively with the stored `user.email`, which is the email Google verified at the last sign-in.
- **Admin setup** (`AdminSetup` domain service + `SetUpAdminUseCase`) gives that user every catalogue permission they lack, as ordinary `user_permission` rows with `granted_by = null`. It runs:
  1. **On sign-in**: in `CompleteSignInUseCase`, after the user is upserted, inside the same `SignInStore.completeSignIn` transaction, when the user's email matches. This covers the first production deploy: the account doesn't exist until the GM's first sign-in, and that sign-in creates it already holding everything.
  2. **On startup**: `onApplicationBootstrap` in `identity`. If a user with that email exists, top up their permissions (new catalogue entries shipped by a deploy). Also delete `identity.permission.manage` from every other user, so the setting alone decides who manages permissions. Every step is idempotent, so two replicas starting at once can both run it safely. A failure is logged and doesn't stop startup: the next sign-in repeats the top-up.
- **Permission management is a permission**: `identity.permission.manage`, marked `grantable: false`. `ListUsers`, `GrantPermission` and `RevokePermission` require it. `identity` reads it from its own database for these calls, never from the metadata, so a just-revoked manager can't act during the cache window. The API refuses to grant or revoke it (`PERMISSION_NOT_GRANTABLE`): only admin setup gives it and only startup takes it away. Nobody can grant themselves admin.
- **Request time knows nothing about admins.** `ValidateSession` returns the stored grants (filtered to the catalogue). The gateway, services and the web app see only `permissions`.

**Why:** one place decides access (the `user_permission` rows), and nothing compares emails per request. The first-deploy case is covered by the sign-in hook, so no setup step, seed or redeploy is needed. **Trade-off:** removing the admin's email takes away `identity.permission.manage` only on the next `identity` restart (deploys restart it). The admin's other permissions stay until someone with `identity.permission.manage` revokes them, the same as any user's. If the admin revokes one of their own grantable permissions, the next sign-in or restart restores it. That is acceptable: the admin is meant to hold everything.

### 4. identity: domain and use cases (in the existing `users` module)

Grants are data about users, and `ValidateSession` and `CompleteSignIn` (already in `users`) need them, so they live in `users` rather than a new module with a facade.

- `domain/admin-email.ts`: `AdminEmail` value object, from the optional setting (trimmed, lower-cased); `matches(email)`.
- `domain/permission-grant.ts`: `PermissionGrant` `{ userId, permission, grantedBy: string | null, grantedAt }`.
- `domain/admin-setup.ts`: `missingAdminGrants(userId, held, now) → PermissionGrant[]` (every catalogue permission not held, `grantedBy` null).
- Errors: `UnknownPermissionError` (invalid, `UNKNOWN_PERMISSION`), `PermissionNotGrantableError` (invalid, `PERMISSION_NOT_GRANTABLE`), `UserNotFoundError` (not_found, `USER_NOT_FOUND`). A missing `identity.permission.manage` uses `service-kit`'s `PermissionRequiredError` (Decision 5).
- Port `PermissionGrantRepository`: `listForUser(userId)`, `listForUsers(userIds) → Map`, `add(grants[])` (a pair that exists is kept as it was), `remove(userId, permission)` (no-op if absent), `removeFromAllExcept(permission, userId | null)`. `UserRepository` gains `list()` (all users, by display name) and `findByEmail(email)` (case-insensitive; the latest-signed-in user if several share an email). `SignInStore.completeSignIn` takes the extra grants to write in its transaction.
- Use cases:
  - `CompleteSignInUseCase`: when `AdminEmail.matches(profile.email)`, loads the user's grants and passes `missingAdminGrants` to `completeSignIn`.
  - `SetUpAdminUseCase` (startup): the steps in Decision 3, then logs `{ adminFound, added, removedManagers }` (counts and ids, never emails).
  - `ValidateSessionUseCase`: unchanged session logic. It also loads the user's grants (one indexed read) and returns them.
  - `ListUsersUseCase(actor)`, `GrantPermissionUseCase(actor, userId, permission)`, `RevokePermissionUseCase(…)`: check the name (`isPermission`, then `isGrantable` for grant and revoke); load the actor's grants from the database and require `identity.permission.manage`; check the target exists; add or remove; log `{ actorId, userId, permission }` at info.

### 5. Who enforces what

| Rule | Enforced by | Where |
|---|---|---|
| `identity.permission.manage` for listing users, granting, revoking | `identity` | the three use cases, from its own data |
| Only catalogue and grantable names are granted or revoked | `identity` | `Grant`/`Revoke` use cases |
| Who is admin | `identity` | admin setup only (sign-in, startup) |
| `character.*` | `character` (later) | its use cases via `Actor.can` |
| `activity.history.read` | `activity` (later) | its use cases via `Actor.can` |
| Early refusal (optional) | gateway `@RequirePermission` | shortcut only; never the sole check |
| Hide actions, gate screens | web | UX only; decides nothing |

### 6. service-kit: `Actor`

`packages/service-kit/src/auth/`:
- `Actor` class: `userId`, `permissions: ReadonlySet<Permission>`, `can(p)`, `require(p)` (throws `PermissionRequiredError`: `forbidden`, `PERMISSION_REQUIRED`, message names the permission; the existing `GrpcExceptionFilter` carries it to the gateway, which puts the message in `detail`).
- `actorFromMetadata(metadata)`: reads `x-user-id` (required; missing → `NotAuthenticatedError`, `unauthenticated`) and `x-user-permissions` (comma-separated, unknown names dropped).
- `actorMetadata(actor) → Record<string,string>`: the inverse, for the gateway and any service that calls another on a user's behalf.
- `service-kit` depends on `@meridian/permissions`. It stays free of web dependencies.

### 7. Contracts

**gRPC** `meridian.identity.v1.IdentityService`. Everything is additive, so nothing breaks and `buf breaking` passes.

| Change | Actor metadata | Errors (`meridian-error-code`) |
|---|---|---|
| `User` gains `repeated string permissions = 6` | — | — |
| `ValidateSession`, `CompleteSignIn` fill it | none (internal) | unchanged |
| `ListUsers() → (repeated User users)` | `x-user-id` required | `NOT_AUTHENTICATED`, `PERMISSION_REQUIRED` |
| `GrantPermission(user_id, permission) → ()` | `x-user-id` required | `NOT_AUTHENTICATED`, `PERMISSION_REQUIRED`, `UNKNOWN_PERMISSION`, `PERMISSION_NOT_GRANTABLE` (invalid argument), `USER_NOT_FOUND` |
| `RevokePermission(user_id, permission) → ()` | `x-user-id` required | same |

**REST** (schemas in `packages/api-schemas`):

| Route | Auth | Response |
|---|---|---|
| `GET /api/me` | session | `MeResponse` gains `permissions: string[]` (additive) |
| `GET /api/users` | session (+ `identity.permission.manage`, by identity) | 200 `UserListResponse` `{ users: UserSummary[] }`; `UserSummary` = `id`, `displayName`, `email`, `avatarUrl?`, `permissions`, `lastSignedInAt` |
| `PUT /api/users/{userId}/permissions/{permission}` | session, Origin | 204; 400 `UNKNOWN_PERMISSION` / `PERMISSION_NOT_GRANTABLE`, 403 `PERMISSION_REQUIRED`, 404 `USER_NOT_FOUND` |
| `DELETE /api/users/{userId}/permissions/{permission}` | session, Origin | 204; same errors |

`PUT`/`DELETE` on the grant itself make both idempotent by HTTP meaning, matching the spec. The REST schema types `permissions` as `string[]` and the web app narrows it with `isPermission` (Decision 1). The gateway validates `{permission}` only as a string, so the "unknown" answer comes from `identity`.

**Ports:** `identity` gains `PermissionGrantRepository`, `UserRepository.list` / `findByEmail`, and grants in `SignInStore.completeSignIn`. The gateway's `IdentityClient` gains `listUsers(actor)`, `grantPermission(actor, userId, permission)` and `revokePermission(…)`, and its adapter sends `actorMetadata(actor)`.

**Kafka:** none.

### 8. Gateway mechanics

- `Actor` comes from `service-kit` (replacing the local `{ userId }` interface). `SessionGuard` builds it from the validated session's `user.id` and `permissions`.
- `SessionCache` keeps a secondary index `userId → token hashes`. After a successful grant or revoke, the gateway calls `cache.deleteUser(userId)`, so on this instance the change applies on the user's next request. Other instances rely on the 30 s TTL, which is the spec's bound.
- `@RequirePermission(p)` plus a global `PermissionGuard` that runs after `SessionGuard`: 403 problem `PERMISSION_REQUIRED` with `detail` naming `p`. The users routes use it with `identity.permission.manage` as the shortcut; `identity` still checks. It's also tested with a test-only controller, ready for `character`.
- `ProblemDetailsFilter` already maps gRPC `PERMISSION_DENIED`/`INVALID_ARGUMENT`/`NOT_FOUND` with `meridian-error-code` to 403/400/404. It is checked, not changed.
- `users` module in the gateway: `UsersController` (the three routes), with `@CurrentActor()`.

### 9. Configuration

- `identity`: `ADMIN_EMAIL` (optional email; unset means no admin, and startup removes `identity.permission.manage` from everyone). Not secret, but personal data, so it is never logged. `pnpm env:generate` updates `docs/env.md` and `.env.example`.
- Compose (dev and e2e): `ADMIN_EMAIL: ${ADMIN_EMAIL:-admin@test.meridian.local}` for identity. This makes the fake provider's `admin` user the admin, and a developer using a real local Google client can put their own email in `infra/compose/.env`.
- Production: the GM's Google email goes in the TrueNAS app env before the first deploy. The runbook (issue #7) says: deploy, then sign in once.

### 10. Web

- `useSession` returns `user` with `permissions: Permission[]` (narrowed). `shared/hooks/useCan.ts`: `useCan(p): boolean`.
- `app/RequirePermission.tsx` (`permission` prop): reads `useSession`, redirects signed-out visitors like `<RequireSession>`, and renders `NotAllowedPage` (new, in `app/`) when the permission is missing. UX only.
- `features/admin/`: route `/admin/users` (lazy, behind `<RequirePermission permission="identity.permission.manage">`); `api/users.api.ts`; hooks `useUsers` (query key `['users']`) and `useTogglePermission` (`PUT`/`DELETE`, optimistic update of the `['users']` cache, rollback and toast on error, and also invalidate `['session']` when the target is the current user); feature UI `UsersScreen`: a `Table` with a row per user (avatar, name, email, an "Admin" badge when the user holds `identity.permission.manage`, the permissions they hold) and a per-row `DropdownMenu` of `DropdownMenuCheckboxItem`s, one per grantable permission labelled with its description, which stays open while the admin ticks several; container.
- Account menu: a "Users" item when `useCan('identity.permission.manage')`. Account page: a "What you can do" panel (permission descriptions, or "No special permissions").
- **Desktop only for the Users screen:** managing permissions is a desk chore, so the screen is a table built for desktop; on a narrow screen it scrolls sideways inside its panel and gets no phone layout. A table lets the GM compare users down a column; the permissions sit in a dropdown so the row stays one line however many permissions the catalogue grows to. The Account page panel and the menu item are used on phones.
- `@meridian/ui`: a new `Table` (header as an ink strip of display capitals, rows on paper with ink rules, sideways scroll in its own wrapper) and `DropdownMenuCheckboxItem` (an inked box with the tick, same 44 px items), each with stories and visual baselines.

### 11. ADR and skill updates (part of this change)

- **ADR-019:** replace "Admins come from config" and "Only admins grant and revoke" with Decision 3. One `ADMIN_EMAIL`; admin setup on sign-in and startup writes ordinary grants. Managing permissions is the non-grantable permission `identity.permission.manage`, given and taken only by admin setup. Requests carry only permissions; there is no implicit "admin holds everything" at validation. Also record the error codes (`PERMISSION_NOT_GRANTABLE`) and that readers drop unknown names. Update its "Why" (the first-admin problem is solved by the sign-in hook) and "Consequences".
- **`CLAUDE.md`** (Architecture rules → Authorization): `ADMIN_EMAILS` … "hold every permission" becomes `ADMIN_EMAIL`, which is given every permission at sign-in and startup.
- **`frontend-architecture`:** mention `NotAllowedPage` next to `<RequirePermission>`.
- **`backend-gateway-endpoint`:** "effective permissions: an admin gets the whole catalogue" becomes "the user's stored permissions".
- **`backend-grpc-endpoint` / `backend-architecture`:** point to `service-kit`'s `Actor`, `actorFromMetadata` and `actorMetadata` by their real paths.
- **`e2e-testing`:** `ADMIN_EMAILS` becomes `ADMIN_EMAIL`; confirm the `admin` / `gm` fixture text matches the implementation.

### 12. Skills that apply

`backend-architecture`, `backend-persistence`, `backend-grpc-endpoint`, `backend-gateway-endpoint`, `backend-infra-adapter` (new env var), `backend-testing`; `frontend-architecture`, `frontend-data` (optimistic mutation), `frontend-ui-kit`, `frontend-testing`; `e2e-testing`. Not `backend-events` (no Kafka). Not `frontend-forms`: the checkboxes are immediate toggles, not a form.

## Risks / Trade-offs

- [Removing or changing `ADMIN_EMAIL` applies only on the next `identity` restart] → changing the env means redeploying the app on TrueNAS, which restarts it.
- [A former admin keeps their grantable permissions] → the new admin revokes them on the Users screen, like any user's.
- [The admin revokes their own grantable permission and it comes back] → intended: the admin holds everything; documented in ADR-019.
- [Admin setup at startup fails, for example because the database isn't ready] → logged and startup continues. The sign-in path repeats the top-up, and the next start retries the clean-up.
- [Grant reaches other gateway instances only after up to 30 s] → acceptable, and that is the spec's bound. One instance today, and this instance drops the user's cache entries at once.
- [Metadata permissions are trusted by services] → as for `x-user-id` (ADR-019): only the gateway can reach services (ADR-009 networks). `identity` never trusts them for `identity.permission.manage`.
- [Every validation now reads grants] → one indexed query per validation, and validations happen at most every 30 s per session.
- [Several accounts share the admin's email (Google allowed an email change)] → only the latest-signed-in one gets setup on startup. Each one that signs in with it gets setup on sign-in, and the next restart removes `identity.permission.manage` from all but that one.

## Migration Plan

- New Prisma migration in `identity`: create `user_permission`. It runs as the existing `identity-migrate` job, with no data to migrate.
- Deploy order doesn't matter: the new proto field is additive, the old gateway ignores it, and the new gateway treats a missing field as "no permissions".
- Rollback: revert the images. The table can stay, and a later forward migration can drop it.
- Production: set `ADMIN_EMAIL` to the GM's Google email in the TrueNAS app env, deploy, then sign in once.

## Open Questions

- Should granting or revoking also show in `activity`'s history? Leaning yes, via `UserPermissionsChanged` when `activity` exists.
- Whether the `gm` bundle should become a role in `identity` once more permissions exist.
