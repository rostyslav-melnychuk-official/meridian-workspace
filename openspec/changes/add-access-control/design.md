# Design

## Context

`add-google-sign-in` is merged: `identity` owns `user`, `session` and `sign_in_attempt`; `ValidateSession` returns the user's profile; the gateway's global `SessionGuard` caches validated sessions for 30 s (keyed by token hash) and attaches an `Actor` of `{ userId }`; `GET /api/me` returns the profile; the web app has `useSession`, `<RequireSession>`, the account menu and the Account page. Nothing knows about permissions yet, and no service other than `identity` exists.

ADR-019 decides the model. The skills already assume its pieces: `backend-architecture` §5 (`Actor` with `can()`, relationship then permission, `PERMISSION_REQUIRED`), `backend-grpc-endpoint` (`actorFromMetadata`), `backend-gateway-endpoint` (`x-user-permissions`, `@RequirePermission`), `frontend-architecture` (`<RequirePermission>`) and `e2e-testing` (`admin` and `gm` test users). This change builds them. Requirements are in `specs/access-control/spec.md`.

## Goals / Non-Goals

**Goals:**
- A service that arrives later (first `character`) checks `actor.can('character.sheet.create')` in a use case and gets the right answer with no further plumbing.
- Admin status and grants are decided only in `identity`; nobody else knows what an admin is (ADR-019).
- The GM can sign in as admin and grant the `gm` permissions from a phone.

**Non-Goals:**
- Enforcing `character.*` / `activity.*` (their services don't exist yet).
- Roles, scoped grants, Kafka events from `identity` (see proposal, out of scope).
- Cross-instance cache invalidation (one gateway instance today; the 30 s bound covers more).

## Decisions

### 1. Catalogue: `packages/permissions`

```ts
export const PERMISSIONS = {
  'character.sheet.create': { domain: 'character', description: 'Create character sheets' },
  // … the five phase-1 permissions from the spec
} as const satisfies Record<string, PermissionInfo>;
export type Permission = keyof typeof PERMISSIONS;
export const ALL_PERMISSIONS: readonly Permission[];
export function isPermission(name: string): name is Permission;
```

Plain TS with no runtime dependencies, built like `api-schemas` (ESM, used by Node services and Vite). A unit test checks every name against `^[a-z]+(-[a-z]+)*(\.[a-z]+(-[a-z]+)*){2}$` and that `domain` equals the first segment. Descriptions are English data for admins. They are not message IDs: the UI shows them as written, the same way it shows vault content.

**Declared before enforced:** the five permissions are added now, while ADR-019 says "added by the specs that need them". That keeps to its rule: this change is the spec that needs them, because the Users screen and the `gm` fixture grant them. `character` and `activity` enforce them when they arrive. Granting one before its service exists is harmless.

On the wire (gRPC, REST, metadata), a permission is its plain string. Every reader filters unknown names with `isPermission` instead of failing. Then an SPA tab left open across a deploy, or a grant whose permission was later deprecated, doesn't break `/api/me` or make a service throw.

### 2. Data and ownership (all owned by `identity`)

| Table | Columns | Notes |
|---|---|---|
| `user_permission` | `user_id` → `user` (cascade), `permission` text, `granted_by` uuid → `user` (restrict), `granted_at` timestamptz, `created_at`/`updated_at` | Primary key (`user_id`, `permission`). No foreign key to the catalogue (it is code); `identity` refuses names outside it. |

Admin status is **not stored**. It is computed from the stored `user.email` (the Google-verified email at the last sign-in) and `ADMIN_EMAILS` whenever it's needed. So removing an email from config needs no data change, and there is no flag that could drift.

### 3. identity: domain and use cases (in the existing `users` module)

Grants are data about users, and `ValidateSession` (already in `users`) needs them, so they live in `users` rather than a new module with a facade.

- `domain/admin-emails.ts`: `AdminEmails` value object, parsed from the comma-separated setting (trimmed, lower-cased, empties dropped); `includes(email)`.
- `domain/access.ts`: `effectivePermissions(user, grants, admins): { isAdmin, permissions: Permission[] }`. Admins get `ALL_PERMISSIONS`. Others get their grants filtered with `isPermission`, in catalogue order. `requireAdmin(user, admins)` throws `AdminRequiredError` (`forbidden`, `ADMIN_REQUIRED`).
- `domain/permission-grant.ts`: `PermissionGrant` `{ userId, permission, grantedBy, grantedAt }`.
- Errors: `AdminRequiredError` (forbidden), `UnknownPermissionError` (invalid, `UNKNOWN_PERMISSION`), `UserNotFoundError` (not_found, `USER_NOT_FOUND`).
- Port `PermissionGrantRepository`: `listForUser(userId)`, `listForUsers(userIds) → Map`, `add(grant)` (no-op if the pair exists, keeping the original row), `remove(userId, permission)` (no-op if absent). `UserRepository` gains `list()` (all users, by display name).
- Use cases:
  - `ValidateSessionUseCase`: unchanged session logic. It also loads the user's grants (one indexed read) and returns `effectivePermissions`.
  - `ListUsersUseCase(actor)`: loads the actor's user, `requireAdmin`, then lists users with their effective permissions and admin flag (two queries).
  - `GrantPermissionUseCase(actor, userId, permission)` / `RevokePermissionUseCase(…)`: `isPermission` check, then load the actor and `requireAdmin` (from the database, never from metadata), check the target exists, add or remove the grant, and log `{ actorId, userId, permission }` at info.
- `CompleteSignInUseCase` is unchanged. Admin status isn't stored, so sign-in doesn't touch it.

### 4. Who enforces what

| Rule | Enforced by | Where |
|---|---|---|
| Only admins list users, grant and revoke | `identity` (owns grants) | the three use cases, `requireAdmin` from its own data |
| Only catalogue names are granted | `identity` | `Grant`/`Revoke` use cases |
| `character.*` | `character` (later) | its use cases via `Actor.can` |
| `activity.history.read` | `activity` (later) | its use cases via `Actor.can` |
| Early refusal (optional) | gateway `@RequirePermission` | shortcut only; never the sole check |
| Hide actions, gate screens | web | UX only; decides nothing |

### 5. service-kit: `Actor`

`packages/service-kit/src/auth/`:
- `Actor` class: `userId`, `permissions: ReadonlySet<Permission>`, `can(p)`, `require(p)` (throws `PermissionRequiredError`: `forbidden`, `PERMISSION_REQUIRED`, message names the permission; the existing `GrpcExceptionFilter` carries it to the gateway, which puts the message in `detail`).
- `actorFromMetadata(metadata)`: reads `x-user-id` (required; missing → `NotAuthenticatedError`, `unauthenticated`) and `x-user-permissions` (comma-separated, unknown names dropped).
- `actorMetadata(actor) → Record<string,string>`: the inverse, for the gateway and any service that calls another on a user's behalf.
- `service-kit` depends on `@meridian/permissions`. It stays free of web dependencies.

### 6. Contracts

**gRPC** `meridian.identity.v1.IdentityService`. Everything is additive, so nothing breaks and `buf breaking` passes.

| Change | Actor metadata | Errors (`meridian-error-code`) |
|---|---|---|
| `User` gains `repeated string permissions = 6` (effective) and `bool is_admin = 7` | — | — |
| `ValidateSession` fills them | none (internal) | unchanged |
| `ListUsers() → (repeated User users)` | `x-user-id` required | `NOT_AUTHENTICATED`, `ADMIN_REQUIRED` |
| `GrantPermission(user_id, permission) → ()` | `x-user-id` required | `NOT_AUTHENTICATED`, `ADMIN_REQUIRED`, `UNKNOWN_PERMISSION` (invalid argument), `USER_NOT_FOUND` |
| `RevokePermission(user_id, permission) → ()` | `x-user-id` required | same |

Existing RPCs keep their behaviour. `CompleteSignIn`'s `User` also fills the new fields.

**REST** (schemas in `packages/api-schemas`):

| Route | Auth | Response |
|---|---|---|
| `GET /api/me` | session | `MeResponse` gains `permissions: string[]`, `isAdmin: boolean` (additive) |
| `GET /api/users` | session (+ admin, by identity) | 200 `UserListResponse` `{ users: UserSummary[] }`; `UserSummary` = `id`, `displayName`, `email`, `avatarUrl?`, `isAdmin`, `permissions`, `lastSignedInAt` |
| `PUT /api/users/{userId}/permissions/{permission}` | session, Origin | 204; 400 `UNKNOWN_PERMISSION`, 403 `ADMIN_REQUIRED`, 404 `USER_NOT_FOUND` |
| `DELETE /api/users/{userId}/permissions/{permission}` | session, Origin | 204; same errors |

`PUT`/`DELETE` on the grant itself make both idempotent by HTTP meaning, matching the spec. The REST schema types `permissions` as `string[]` and the web app narrows it with `isPermission` (Decision 1). The gateway validates `{permission}` only as a string, so the "unknown" answer comes from `identity`.

**Ports:** `identity` gains `PermissionGrantRepository` and `UserRepository.list`. The gateway's `IdentityClient` gains `listUsers(actor)`, `grantPermission(actor, userId, permission)` and `revokePermission(…)`, and its adapter sends `actorMetadata(actor)`.

**Kafka:** none.

### 7. Gateway mechanics

- `Actor` comes from `service-kit` (replacing the local `{ userId }` interface). `SessionGuard` builds it from the validated session's `user.id` and `permissions`.
- `SessionCache` keeps a secondary index `userId → token hashes`. After a successful grant or revoke, the gateway calls `cache.deleteUser(userId)`, so on this instance the change applies on the user's next request. Other instances, and `ADMIN_EMAILS` changes, rely on the 30 s TTL, which is the spec's bound.
- `@RequirePermission(p)` plus a global `PermissionGuard` that runs after `SessionGuard`: 403 problem `PERMISSION_REQUIRED` with `detail` naming `p`. No route uses it in this change (the user routes are admin-only, which only `identity` knows). It's tested with a test-only controller in the gateway e2e suite, ready for `character`.
- `ProblemDetailsFilter` already maps gRPC `PERMISSION_DENIED`/`INVALID_ARGUMENT`/`NOT_FOUND` with `meridian-error-code` to 403/400/404. It is checked, not changed.
- `users` module in the gateway: `UsersController` (the three routes), with `@CurrentActor()`.

### 8. Configuration

- `identity`: `ADMIN_EMAILS` (string, default empty = no admins, comma-separated, not secret but personal data, so it is never logged). It is described in the env schema. `pnpm env:generate` updates `docs/env.md` and `.env.example`.
- Compose (dev and e2e): `ADMIN_EMAILS: ${ADMIN_EMAILS:-admin@test.meridian.local}` for identity. This makes the fake provider's `admin` user an admin, and a developer using a real local Google client can put their own email in `infra/compose/.env`.
- Production: the GM's email goes in the TrueNAS app env (issue #7 runbook gets a line).

### 9. Web

- `useSession` returns `user` with `permissions: Permission[]` (narrowed) and `isAdmin`. `shared/hooks/useCan.ts`: `useCan(p): boolean`.
- `app/RequirePermission.tsx` (`permission` prop) and `app/RequireAdmin.tsx`. Both read `useSession`, redirect signed-out visitors like `<RequireSession>`, and render `NotAllowedPage` (new, in `app/`) when the check fails. They only gate UX.
- `features/admin/`: route `/admin/users` (lazy, behind `<RequireAdmin>`); `api/users.api.ts`; hooks `useUsers` (query key `['users']`) and `useTogglePermission` (`PUT`/`DELETE`, optimistic update of the `['users']` cache, rollback and toast on error, and also invalidate `['session']` when the target is the current user); feature UI `UserList` / `UserCard` (avatar, name, email, admin badge, a `Checkbox` per catalogue permission labelled with its description, all disabled for admins); container.
- Account menu: a "Users" item when `isAdmin`. Account page: a "What you can do" panel (permission descriptions, "Admin: everything", or "No special permissions").
- **Screens on a phone at the table:** the Users screen is mostly a desktop chore but must work at 360 px (one card per user, checkboxes stacked). The Account page panel and the menu item are used on phones.
- `@meridian/ui`: no new component expected. If the card layout needs a `Checkbox` variant, it gets a story.

### 10. ADR and skill updates (part of this change)

- **ADR-019:** add that admin-only operations answer `ADMIN_REQUIRED` (403), and that `GET /api/me` carries `isAdmin` so the web app can show admin screens (UX only). Add that readers drop unknown permission names. No decision changes.
- **`frontend-architecture`:** mention `<RequireAdmin>` next to `<RequirePermission>`, and the `NotAllowedPage`.
- **`backend-grpc-endpoint` / `backend-architecture`:** point to `service-kit`'s `Actor`, `actorFromMetadata` and `actorMetadata` by their real paths.
- **`e2e-testing`:** confirm the `admin` / `gm` fixture text matches the implementation.

### 11. Skills that apply

`backend-architecture`, `backend-persistence`, `backend-grpc-endpoint`, `backend-gateway-endpoint`, `backend-infra-adapter` (new env var), `backend-testing`; `frontend-architecture`, `frontend-data` (optimistic mutation), `frontend-ui-kit`, `frontend-testing`; `e2e-testing`. Not `backend-events` (no Kafka). Not `frontend-forms`: the checkboxes are immediate toggles, not a form.

## Risks / Trade-offs

- [Grant reaches other gateway instances only after up to 30 s] → acceptable, and that is the spec's bound. One instance today, and this instance drops the user's cache entries at once.
- [Metadata permissions are trusted by services] → as for `x-user-id` (ADR-019): only the gateway can reach services (ADR-009 networks). `identity` never trusts them for its admin checks.
- [An admin locks themselves out by editing `ADMIN_EMAILS`] → it needs access to the TrueNAS env anyway, which is also the way back in.
- [Every validation now reads grants] → one indexed query per validation, and validations happen at most every 30 s per session.
- [Grants to permissions that nothing enforces yet] → harmless, and visible to the admin as declared in the catalogue.
- [`granted_by` points at a user] → `restrict` on delete. Users aren't deleted in phase 1. The later delete-user feature decides what happens to grants.

## Migration Plan

- New Prisma migration in `identity`: create `user_permission`. It runs as the existing `identity-migrate` job, with no data to migrate.
- Deploy order doesn't matter: the new proto fields are additive, the old gateway ignores them, and the new gateway treats missing fields as "no permissions".
- Rollback: revert the images. The table can stay, and a later forward migration can drop it.
- Production: set `ADMIN_EMAILS` to the GM's Google email in the TrueNAS app env before or with the deploy.

## Open Questions

- Should granting or revoking also show in `activity`'s history? Leaning yes, via `UserPermissionsChanged` when `activity` exists.
- Whether the `gm` bundle should become a role in `identity` once more permissions exist.
