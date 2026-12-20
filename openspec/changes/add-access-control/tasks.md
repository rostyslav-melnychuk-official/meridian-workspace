# Tasks

## 1. Decisions and contracts

- [ ] 1.1 Update ADR-019 in `docs/architecture-decisions.md` (design §10: `ADMIN_REQUIRED`, `isAdmin` in `GET /api/me` as UX only, unknown names dropped by readers); update `frontend-architecture` (`<RequireAdmin>`, `NotAllowedPage`); verify `grep -rn "x-user-role\|GM_EMAILS" docs CLAUDE.md .claude/skills` finds nothing outside superseded history.
- [ ] 1.2 Create `packages/permissions` (`@meridian/permissions`): `PERMISSIONS` with the five phase-1 entries, `Permission`, `ALL_PERMISSIONS`, `isPermission`; package wiring like `api-schemas` (tsconfig, eslint, vitest from `packages/config`); verify a unit test "access-control › Catalogue names are well formed" (format regex, unique, description and domain present, domain = first segment) and `pnpm turbo run lint typecheck test build --filter @meridian/permissions`.
- [ ] 1.3 Extend `proto/meridian/identity/v1/identity_service.proto`: `User.permissions` (6), `User.is_admin` (7); `ListUsers`, `GrantPermission`, `RevokePermission`, each documented with required actor metadata and error codes (design §6); verify `pnpm buf:lint`, `pnpm buf:breaking`, `pnpm generate`.
- [ ] 1.4 `packages/api-schemas`: `MeResponse` gains `permissions: string[]`, `isAdmin`; new `users.ts` (`UserSummary` with `.meta({ id: 'UserSummary' })`, `UserListResponse`); error codes `ADMIN_REQUIRED`, `PERMISSION_REQUIRED`, `UNKNOWN_PERMISSION`, `USER_NOT_FOUND`; verify schema unit tests (unknown permission strings parse, `avatarUrl` optional) and typecheck.

## 2. service-kit: Actor

- [ ] 2.1 `packages/service-kit/src/auth/`: `Actor` (`can`, `require` → `PermissionRequiredError`), `actorFromMetadata`, `actorMetadata`, exported from the package; depend on `@meridian/permissions`; verify unit tests: round trip through metadata, unknown names dropped, missing `x-user-id` → `unauthenticated`, `require` of a missing permission gives `forbidden` / `PERMISSION_REQUIRED` with the name in the message, and through `GrpcExceptionFilter` becomes `PERMISSION_DENIED` with `meridian-error-code: PERMISSION_REQUIRED`.

## 3. identity: domain and use cases

- [ ] 3.1 Domain in `modules/users/domain/`: `AdminEmails`, `effectivePermissions`, `requireAdmin`, `PermissionGrant`, errors `AdminRequiredError`, `UnknownPermissionError`, `UserNotFoundError`; verify unit tests "access-control › Listed email signs in as admin" (case-insensitive, spaces trimmed), "access-control › New user holds no permissions", grants of an admin don't change their effective set, unknown stored names dropped.
- [ ] 3.2 Port `PermissionGrantRepository` and `UserRepository.list()`, in-memory fakes (on `InMemoryIdentityData`) and contract suites (add keeps the original grant, remove of an absent pair is a no-op, `listForUsers` groups); verify the contract suites pass against the fakes.
- [ ] 3.3 `ValidateSessionUseCase` returns effective permissions and admin status; `AdminEmails` provided from `IdentityConfig`; verify unit tests: admin gets every permission, granted user gets their grants, "access-control › Removed admin loses admin powers" (same user, new `AdminEmails` → no admin).
- [ ] 3.4 `ListUsersUseCase`, `GrantPermissionUseCase`, `RevokePermissionUseCase` with `FixedClock`; verify unit tests "Admin grants a permission" (records granter and time), "Admin revokes a permission", "Granting twice changes nothing", "Grant to an unknown user is refused", "Unknown permission cannot be granted", "Non-admin cannot grant", "Non-admin cannot list users" (holding every permission by grants).

## 4. identity: adapters, configuration and gRPC

- [ ] 4.1 Prisma `UserPermission` model (`user_permission`, composite primary key, `granted_by` restrict) and migration; `PrismaPermissionGrantRepository`, `PrismaUserRepository.list`; verify `prisma migrate dev` applies and the contract suites pass against Postgres in Testcontainers (`pnpm test:int`), including cascade on user delete.
- [ ] 4.2 identity env `ADMIN_EMAILS` (default empty) in `config/env.ts` and `IdentityConfig`; verify an env test (parsing, empty means no admins), `pnpm env:generate` and `pnpm env:check`.
- [ ] 4.3 `UsersGrpcController`: `ListUsers`, `GrantPermission`, `RevokePermission` using `actorFromMetadata`; mapper fills `permissions` / `is_admin` for every `User`; verify mapper unit tests and the in-process e2e test (`test/identity.e2e-spec.ts`): admin grants, grant appears in `ValidateSession`, non-admin gets `PERMISSION_DENIED` + `ADMIN_REQUIRED`, missing `x-user-id` gets `UNAUTHENTICATED`.

## 5. gateway

- [ ] 5.1 Use `service-kit`'s `Actor`; `SessionGuard` builds it with permissions; `IdentityClient` / `GrpcIdentityClient` gain `listUsers`, `grantPermission`, `revokePermission` (sending `actorMetadata`) and map `permissions` / `isAdmin`; verify mapper unit tests (unknown names dropped) and that `GET /api/me` returns the new fields ("access-control › Listed email signs in as admin" with a faked `IdentityClient`).
- [ ] 5.2 `SessionCache.deleteUser(userId)` (secondary index, kept in step with eviction and expiry); verify unit tests (entries for that user gone, others kept, index doesn't grow past the bound).
- [ ] 5.3 `@RequirePermission` and global `PermissionGuard` after `SessionGuard`; verify a gateway e2e test with a test-only controller: "access-control › Request without the permission is refused" (403, `PERMISSION_REQUIRED`, `detail` names it) and allowed with the permission.
- [ ] 5.4 Gateway `users` module: `GET /api/users`, `PUT` / `DELETE /api/users/{userId}/permissions/{permission}` (Origin-checked), dropping the target's cache entries on success; verify gateway e2e tests with a faked `IdentityClient`: 204s, `ADMIN_REQUIRED` → 403, `USER_NOT_FOUND` → 404, `UNKNOWN_PERMISSION` → 400, missing Origin → 403, "access-control › Caller's permissions reach the service" (the fake sees the actor's id and permissions), and `/api/docs-json` lists the routes.

## 6. Dev stack

- [ ] 6.1 Compose dev and e2e: identity `ADMIN_EMAILS: ${ADMIN_EMAILS:-admin@test.meridian.local}`; document in `docs/` how to make your own Google account admin locally and the production setting; MSW handlers for `/api/users` and grant/revoke, and an admin user for `dev:mock`; verify `pnpm env:check`, the e2e stack comes up healthy, and `dev:mock` shows the Users screen.

## 7. Web

- [ ] 7.1 `useSession` narrows `permissions` with `isPermission` and exposes `isAdmin`; `useCan`; verify hook tests (unknown name dropped, admin, no permissions).
- [ ] 7.2 `<RequirePermission>`, `<RequireAdmin>` and `NotAllowedPage`; verify tests: signed-out → sign-in redirect with `returnTo`, lacking → not-allowed screen, allowed → outlet; snapshot of `NotAllowedPage`; layout at 360 px.
- [ ] 7.3 Account page "What you can do" panel; verify tests "access-control › User sees their permissions on the Account page" and "access-control › User without permissions sees none", admin variant; snapshot per state.
- [ ] 7.4 Account menu "Users" item for admins only; verify a test that a non-admin's menu has no Users item (part of "access-control › Non-admin cannot open the Users screen").
- [ ] 7.5 `features/admin`: `users.api.ts`, `useUsers`, `useTogglePermission` (optimistic, rollback with toast, invalidates `['session']` for self); verify hook tests (optimistic tick, rollback on 403, self-grant refreshes the session).
- [ ] 7.6 Users screen UI (`UserList`, `UserCard`), container and lazy route `/admin/users` behind `<RequireAdmin>`; message IDs; verify snapshots (loading, list, error, empty), behaviour tests "access-control › Admin grants a permission on the Users screen" (toggle calls the hook) and "access-control › Admin's own permissions cannot be changed" (disabled controls), axe-clean; check the layout at 360 px and on desktop with Playwright MCP.

## 8. System tests

- [ ] 8.1 `apps/e2e/fixtures/auth.ts`: `admin` user and a `gm` fixture granted the four `character.sheet.*` permissions by `admin` through the public API; a helper to grant or revoke as `admin`; verify in the `phone` and `desktop` projects.
- [ ] 8.2 `tests/access-control/`: "Admin grants a permission on the Users screen" (`@smoke`), "Non-admin cannot open the Users screen", "Granted permission arrives without signing in again" (api, `expect.poll` up to 35 s), "Revoked permission stops working without signing in again" (api), "Non-admin cannot grant" (api), "Unknown permission cannot be granted" (api), "User sees their permissions on the Account page"; verify `pnpm test:system` passes against the e2e stack.

## 9. Integration check

- [ ] 9.1 Run `pnpm turbo run lint typecheck test test:e2e build`, `pnpm test:int`, `pnpm buf:lint`, `pnpm buf:breaking`, `pnpm env:check` and `pnpm test:system`; sign in as `admin` at http://localhost:8080 on a 360 px viewport and on desktop, grant and revoke for `player1`, and find the grant's trace (edge → gateway → identity → Postgres) in Grafana with no email in span attributes or logs.

## Workflow follow-up

- Next: specify the character sheet model (open question 1) and propose the `character` service change, which enforces the `character.sheet.*` permissions with `SheetPolicy`.
- Archive this change after review and merge.
