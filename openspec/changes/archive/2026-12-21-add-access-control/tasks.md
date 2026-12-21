# Tasks

## 1. Decisions and contracts

- [x] 1.1 Update ADR-019 in `docs/architecture-decisions.md`, `CLAUDE.md` (Authorization rule) and the skills listed in design §11 (`ADMIN_EMAIL`, admin setup, `identity.permission.manage`, no implicit admin at validation, `PERMISSION_NOT_GRANTABLE`, unknown names dropped); verify `grep -rn "ADMIN_EMAILS\|x-user-role\|GM_EMAILS\|isAdmin" docs CLAUDE.md .claude/skills` finds nothing outside superseded history.
- [x] 1.2 Create `packages/permissions` (`@meridian/permissions`): `PERMISSIONS` with the six phase-1 entries (with `grantable`), `Permission`, `ALL_PERMISSIONS`, `isPermission`, `isGrantable`; package wiring like `api-schemas` (tsconfig, eslint, vitest from `packages/config`); verify a unit test "access-control › Catalogue names are well formed" (format regex, unique, description, domain = first segment, grantable flag; only `identity.permission.manage` not grantable) and `pnpm turbo run lint typecheck test build --filter @meridian/permissions`.
- [x] 1.3 Extend `proto/meridian/identity/v1/identity_service.proto`: `User.permissions` (6); `ListUsers`, `GrantPermission`, `RevokePermission`, each documented with required actor metadata and error codes (design §7); verify `pnpm buf:lint`, `pnpm buf:breaking`, `pnpm generate`.
- [x] 1.4 `packages/api-schemas`: `MeResponse` gains `permissions: string[]`; new `users.ts` (`UserSummary` with `.meta({ id: 'UserSummary' })`, `UserListResponse`); error codes `PERMISSION_REQUIRED`, `PERMISSION_NOT_GRANTABLE`, `UNKNOWN_PERMISSION`, `USER_NOT_FOUND`; verify schema unit tests (unknown permission strings parse, `avatarUrl` optional, no admin field) and typecheck.

## 2. service-kit: Actor

- [x] 2.1 `packages/service-kit/src/auth/`: `Actor` (`can`, `require` → `PermissionRequiredError`), `actorFromMetadata`, `actorMetadata`, exported from the package; depend on `@meridian/permissions`; verify unit tests: round trip through metadata, unknown names dropped, missing `x-user-id` → `unauthenticated`, `require` of a missing permission gives `forbidden` / `PERMISSION_REQUIRED` with the name in the message, and through `GrpcExceptionFilter` becomes `PERMISSION_DENIED` with `meridian-error-code: PERMISSION_REQUIRED`.

## 3. identity: domain and use cases

- [x] 3.1 Domain in `modules/users/domain/`: `AdminEmail`, `PermissionGrant`, `missingAdminGrants`, errors `UnknownPermissionError`, `PermissionNotGrantableError`, `UserNotFoundError`; verify unit tests "access-control › Admin email is compared case-insensitively" (and trimmed; unset matches nothing) and that `missingAdminGrants` returns only what's missing, granted by the system.
- [x] 3.2 Ports: `PermissionGrantRepository` (`listForUser`, `listForUsers`, `add`, `remove`, `removeFromAllExcept`), `UserRepository.list()` / `findByEmail()`, grants in `SignInStore.completeSignIn`; in-memory fakes (on `InMemoryIdentityData`) and contract suites (add keeps an existing grant as it was, remove of an absent pair is a no-op, `listForUsers` groups, `findByEmail` case-insensitive and latest-signed-in first, `removeFromAllExcept` spares the one user); verify the contract suites pass against the fakes.
- [x] 3.3 `CompleteSignInUseCase` runs admin setup for the matching email; `ValidateSessionUseCase` returns stored permissions; verify unit tests "access-control › Admin's first sign-in on an empty database", "access-control › New user holds no permissions", the admin's later sign-in tops up only what's missing, and validation does no email check (a stored admin whose email is no longer `ADMIN_EMAIL` still gets their stored permissions).
- [x] 3.4 `SetUpAdminUseCase` (startup); verify unit tests "access-control › New permission reaches the admin on restart" (others unchanged), "access-control › Changing the admin email moves permission management" (old admin loses only `identity.permission.manage`), unset `ADMIN_EMAIL` removes it from everyone, no admin account yet does nothing, running twice changes nothing.
- [x] 3.5 `ListUsersUseCase`, `GrantPermissionUseCase`, `RevokePermissionUseCase` with `FixedClock`; verify unit tests "Admin grants a permission" (records granter and time), "Admin revokes a permission", "Granting twice changes nothing", "Grant to an unknown user is refused", "Unknown permission cannot be granted", "Permission management cannot be granted" (and cannot be revoked), "User without the manage permission cannot grant", "User without the manage permission cannot list users" (manage read from the store, not from the actor: an actor claiming it without a stored grant is refused).

## 4. identity: adapters, configuration and gRPC

- [x] 4.1 Prisma `UserPermission` model (`user_permission`, composite primary key, `granted_by` nullable, set null) and migration; `PrismaPermissionGrantRepository`, `PrismaUserRepository.list` / `findByEmail`, admin grants inside `PrismaIdentityStore.completeSignIn`'s transaction; verify `prisma migrate dev` applies and the contract suites pass against Postgres in Testcontainers (`pnpm test:int`), including cascade on user delete and rollback of the grants when the session insert fails.
- [x] 4.2 identity env `ADMIN_EMAIL` (optional email) in `config/env.ts` and `IdentityConfig`; admin setup in `onApplicationBootstrap` (errors logged, startup continues); verify an env test (invalid email refused, unset allowed), a test that a failing setup doesn't stop the app, `pnpm env:generate` and `pnpm env:check`.
- [x] 4.3 `UsersGrpcController`: `ListUsers`, `GrantPermission`, `RevokePermission` using `actorFromMetadata`; mapper fills `permissions` for every `User`; verify mapper unit tests and the in-process e2e test (`test/identity.e2e-spec.ts`): the admin signs in through the fake provider and holds everything, grants to another user, the grant appears in `ValidateSession`, a non-manager gets `PERMISSION_DENIED` + `PERMISSION_REQUIRED`, missing `x-user-id` gets `UNAUTHENTICATED`.

## 5. gateway

- [x] 5.1 Use `service-kit`'s `Actor`; `SessionGuard` builds it with permissions; `IdentityClient` / `GrpcIdentityClient` gain `listUsers`, `grantPermission`, `revokePermission` (sending `actorMetadata`) and map `permissions`; verify mapper unit tests (unknown names dropped) and that `GET /api/me` returns `permissions` with a faked `IdentityClient`.
- [x] 5.2 `SessionCache.deleteUser(userId)` (secondary index, kept in step with eviction and expiry); verify unit tests (entries for that user gone, others kept, index doesn't grow past the bound).
- [x] 5.3 `@RequirePermission` and global `PermissionGuard` after `SessionGuard`; verify a gateway e2e test with a test-only controller: "access-control › Request without the permission is refused" (403, `PERMISSION_REQUIRED`, `detail` names it) and allowed with the permission.
- [x] 5.4 Gateway `users` module: `GET /api/users`, `PUT` / `DELETE /api/users/{userId}/permissions/{permission}` (Origin-checked, `@RequirePermission('identity.permission.manage')`), dropping the target's cache entries on success; verify gateway e2e tests with a faked `IdentityClient`: 204s, `PERMISSION_REQUIRED` → 403, `USER_NOT_FOUND` → 404, `UNKNOWN_PERMISSION` / `PERMISSION_NOT_GRANTABLE` → 400, missing Origin → 403, "access-control › Caller's permissions reach the service" (the fake sees the actor's id and permissions), and `/api/docs-json` lists the routes.

## 6. Dev stack

- [x] 6.1 Compose dev and e2e: identity `ADMIN_EMAIL: ${ADMIN_EMAIL:-admin@test.meridian.local}`; document in `docs/` how to make your own Google account the admin locally, and the production steps (set `ADMIN_EMAIL`, deploy, sign in once); MSW handlers for `/api/users` and grant/revoke, and an admin user for `dev:mock`; verify `pnpm env:check`, the e2e stack comes up healthy, and `dev:mock` shows the Users screen.

## 7. Web

- [x] 7.1 `useSession` narrows `permissions` with `isPermission`; `useCan`; verify hook tests (unknown name dropped, all permissions, no permissions).
- [x] 7.2 `<RequirePermission>` and `NotAllowedPage`; verify tests: signed-out → sign-in redirect with `returnTo`, lacking → not-allowed screen, allowed → outlet; snapshot of `NotAllowedPage`; layout at 360 px.
- [x] 7.3 Account page "What you can do" panel; verify tests "access-control › User sees their permissions on the Account page" and "access-control › User without permissions sees none"; snapshot per state.
- [x] 7.4 Account menu "Users" item only with `identity.permission.manage`; verify a test that a user without it has no Users item (part of "access-control › Non-admin cannot open the Users screen").
- [x] 7.5 `features/admin`: `users.api.ts`, `useUsers`, `useTogglePermission` (optimistic, rollback with toast, invalidates `['session']` for self); verify hook tests (optimistic tick, rollback on 403, self-grant refreshes the session).
- [x] 7.6 Users screen UI (`UserList`, `UserCard`), container and lazy route `/admin/users` behind `<RequirePermission permission="identity.permission.manage">`; message IDs; verify snapshots (loading, list, error, empty), behaviour tests "access-control › Admin grants a permission on the Users screen" (toggle calls the hook) and "access-control › Admin is marked on the Users screen" (badge, no checkbox for the non-grantable permission), axe-clean; check the layout at 360 px and on desktop with Playwright MCP.

## 8. System tests

- [x] 8.1 `apps/e2e/fixtures/auth.ts`: `admin` user and a `gm` fixture granted the four `character.sheet.*` permissions by `admin` through the public API; a helper to grant or revoke as `admin`; verify in the `phone` and `desktop` projects.
- [x] 8.2 `tests/access-control/`: "Admin grants a permission on the Users screen" (`@smoke`), "Non-admin cannot open the Users screen", "Admin's first sign-in on an empty database" (api: `admin` holds every permission), "Granted permission arrives without signing in again" (api, `expect.poll` up to 35 s), "Revoked permission stops working without signing in again" (api), "User without the manage permission cannot grant" (api), "Permission management cannot be granted" (api), "Unknown permission cannot be granted" (api), "User sees their permissions on the Account page"; verify `pnpm test:system` passes against the e2e stack.

## 9. Integration check

- [x] 9.1 Run `pnpm turbo run lint typecheck test test:e2e build`, `pnpm test:int`, `pnpm buf:lint`, `pnpm buf:breaking`, `pnpm env:check` and `pnpm test:system`; sign in as `admin` at http://localhost:8080 on a 360 px viewport and on desktop, grant and revoke for `player1`, and find the grant's trace (edge → gateway → identity → Postgres) in Grafana with no email in span attributes or logs.

## Workflow follow-up

- Next: specify the character sheet model (open question 1) and propose the `character` service change, which enforces the `character.sheet.*` permissions with `SheetPolicy`.
- Archive this change after review and merge.

## 10. Users screen as a table

- [x] 10.1 `@meridian/ui`: `Table` (`Table`, `TableHeader`, `TableBody`, `TableRow`, `TableHead`, `TableCell`, `TableCaption`) and `DropdownMenuCheckboxItem`; exported; stories (default, long Ukrainian text, on the page, keyboard toggling); verify story tests with axe and update visual baselines.
- [x] 10.2 Users screen: replace the cards with a `Table` (user, email, permissions held, permissions menu), the "Admin" badge in the user cell, a per-row `DropdownMenu` of checkbox items that stays open while toggling; no phone layout (sideways scroll); verify UI snapshots and behaviour tests "access-control › Admin grants a permission on the Users screen" and "access-control › Admin is marked on the Users screen"; check desktop with Playwright MCP.
- [x] 10.3 System tests: Users screen steps use the row and the permissions menu; verify `pnpm test:system` against the e2e stack.
