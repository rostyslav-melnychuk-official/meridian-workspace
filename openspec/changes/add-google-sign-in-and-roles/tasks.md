# Tasks

## 1. Decisions and contracts

- [ ] 1.1 Update ADR-008, ADR-002 and ADR-014 in `docs/architecture-decisions.md` and the roles/authorization wording in `CLAUDE.md` as listed in design §5; verify no remaining mention of `GM_EMAILS`, `SESSION_SECRET` or `passport-google-oauth20` (`grep -rn` over `docs/ CLAUDE.md .claude/skills`), and update `backend-gateway-endpoint` §3 and `e2e-testing` (fake sign-in, `admin` test user) to match.
- [ ] 1.2 Extend `proto/meridian/identity/v1/identity_service.proto` with `StartSignIn`, `CompleteSignIn`, `ValidateSession`, `SignOut`, `ListUsers`, `SetUserRole`, the `User` message and `Role` enum, each documented with actor and error codes (design §6); verify `pnpm buf:lint`, `pnpm buf:breaking` and `pnpm generate` pass.
- [ ] 1.3 Add `packages/api-schemas/src/auth.ts` (`MeResponse`, sign-in error codes) and `users.ts` (`UserResponse`, `UserListResponse`, `SetUserRoleRequest` accepting only `gm` | `player`) with `.meta({ id })`; export from the index; verify a unit test that `SetUserRoleRequest` rejects `admin` and `pnpm --filter @meridian/api-schemas typecheck` pass.

## 2. identity: domain and use cases

- [ ] 2.1 Create `modules/users/domain/`: `User` entity, `Role`, `RolePolicy.roleOnSignIn` and `assertCanSetRole`, `ReturnTo` (safe in-app path), and `DomainError`s (`ADMIN_ROLE_REQUIRED`, `ADMIN_ROLE_MANAGED_BY_CONFIG`, `USER_NOT_FOUND`, `EMAIL_NOT_VERIFIED`, `SIGN_IN_EXPIRED`, `SIGN_IN_FAILED`, `NOT_AUTHENTICATED`); add the `backendLayers()` lint rule for the new folders; verify unit tests named after the `user-roles` scenarios (listed email in any case → admin, removed admin → player, new → player, admin target refused) and `ReturnTo` (`https://evil.example/`, `//evil.example/`, `/\evil` → `/`).
- [ ] 2.2 Define ports in `modules/users/application/ports/` (`OAuthProvider`, `UserRepository`, `SessionRepository`, `SignInStore`, `TokenGenerator`) with in-memory fakes in `__fakes__/` and contract suites in `__contracts__/`; verify the contract suites pass against the fakes.
- [ ] 2.3 Implement `StartSignInUseCase` and `CompleteSignInUseCase` (attempt single-use and 10-minute expiry, verified email only, upsert by Google subject with profile refresh, admin rule, session creation) with `FixedClock`; verify unit tests for the `authentication` scenarios: first sign-in creates a player, returning user keeps their account, unverified email refused, stale sign-in refused, reused state refused.
- [ ] 2.4 Implement `ValidateSessionUseCase` (sliding 30 days, at most one write per hour) and `SignOutUseCase` (idempotent); verify unit tests: session extended by use (20 days), unused session expires (31 days), ended session cannot be reused, no write when last extension < 1 h.
- [ ] 2.5 Implement `ListUsersUseCase` and `SetUserRoleUseCase`, loading the actor's role from `UserRepository` (not from metadata); verify unit tests: admin lists sorted by display name, non-admin refused, promote, demote, admin target refused, unknown user, demoted admin can no longer set roles.

## 3. identity: adapters and configuration

- [ ] 3.1 Prisma schema and migration: `user`, `session`, `sign_in_attempt`, drop `ping` (backend-persistence conventions); switch `PingRepository` to `SELECT 1`; verify `prisma migrate dev` applies cleanly and the existing ping integration test still passes.
- [ ] 3.2 Prisma adapters `PrismaUserRepository`, `PrismaSessionRepository`, `PrismaSignInStore` (completion in one interactive transaction); verify the port contract suites pass against Postgres in Testcontainers (`pnpm test:int`), including the unique `google_subject` and the transaction rollback when session insert fails.
- [ ] 3.3 `CryptoTokenGenerator` (32 random bytes base64url, sha256 hash) and `FakeOAuthProvider` (`fake:<name>`, `fake:unverified-<name>`); verify unit tests and that both pass the `OAuthProvider`/`TokenGenerator` contract suites.
- [ ] 3.4 `GoogleOAuthProvider` with `openid-client` (discovery, PKCE, code exchange, ID token claims, `login_hint`), translating library errors to `SIGN_IN_FAILED`; verify unit tests against a stubbed OIDC issuer (no network) for success, denied consent and invalid code.
- [ ] 3.5 identity env and module wiring: `ADMIN_EMAILS`, `OAUTH_PROVIDER` (`fake` refused when `NODE_ENV=production`), `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET` (secret), `OAUTH_REDIRECT_URL`; `OAuthModule.forRootAsync` choosing the adapter in `app.module.ts`; verify a `define-service-env` test for the production refusal ("Production refuses the fake provider"), then run `pnpm env:generate` and confirm `pnpm env:check` passes.

## 4. identity: gRPC entry points

- [ ] 4.1 `UsersGrpcController` for the six RPCs with proto ↔ domain mappers and `actorFromMetadata` for `ListUsers`/`SetUserRole`; make sure tokens and codes are not logged or recorded on spans; verify mapper unit tests and an in-process e2e test (`test/identity.e2e-spec.ts`, fake provider, Testcontainers Postgres) covering sign-in → validate → sign-out and the error codes in `meridian-error-code`.

## 5. gateway

- [ ] 5.1 Extend `IdentityClient` / `GrpcIdentityClient` and mappers with the new calls and actor metadata; verify mapper unit tests including `Role` enum mapping and error translation.
- [ ] 5.2 Gateway env (`PUBLIC_ORIGIN`, `SESSION_COOKIE_SECURE`), cookie parsing, `SessionCache` (30 s TTL, bounded, keyed by token hash), global `SessionGuard` with `@Public()`, `@CurrentActor()`, `@RequireRole()`; mark `ping` public; verify unit tests for the cache and guard, `pnpm env:generate`/`env:check`, and a gateway e2e test: "Requests without a valid session are rejected".
- [ ] 5.3 `OriginGuard` for state-changing methods under `/api`; verify a gateway e2e test: "Request from another origin is refused" (and missing `Origin` refused).
- [ ] 5.4 Auth controller: `GET /api/auth/google` (sign-in cookie, redirect), `GET /api/auth/google/callback` (state check, session cookie, redirect to `returnTo` or `/sign-in?error=CODE`), `POST /api/auth/logout` (clears cookie and cache entry), `GET /api/me`; verify gateway e2e tests with a faked `IdentityClient`: "Session cookie is set on sign-in" (cookie attributes, no token in body/URL), "Callback from another browser is refused", "Visitor cancels Google's consent screen", "Signed-in user reads their profile", "User signs out".
- [ ] 5.5 Users controller: `GET /api/users`, `PUT /api/users/:id/role` with `@RequireRole('admin')` and problem+json codes; verify gateway e2e tests: "Non-admin cannot list users", "Role admin cannot be granted in the app", and OpenAPI at `/api/docs-json` lists the new routes.

## 6. Dev stack

- [ ] 6.1 Compose: identity `OAUTH_PROVIDER: fake`, `ADMIN_EMAILS: admin@test.meridian.local`, `OAUTH_REDIRECT_URL: http://localhost:8080/api/auth/google/callback`; gateway `PUBLIC_ORIGIN: http://localhost:8080`, `SESSION_COOKIE_SECURE: "false"`; document how to switch to a real local Google client in `docs/` (generated `.env.example` covers the variables); verify `pnpm env:check` and `pnpm stack --profile e2e up -d --build --wait` come up healthy.
- [ ] 6.2 Vite dev proxy rewrites `Origin` to `http://localhost:8080`; add MSW handlers for `/api/me`, `/api/users`, logout for `dev:mock`; verify `pnpm --filter @meridian/web dev` against the stack can sign in and sign out (manual check), and `dev:mock` renders a signed-in user.

## 7. UI kit

- [ ] 7.1 Add `Avatar` (image with initials fallback, Cyrillic initials) and `DropdownMenu` (shadcn on Radix) to `@meridian/ui` if missing, themed per `frontend-ui-kit`; verify stories with story tests (axe) pass and update visual baselines locally (`test:visual:update`).

## 8. Web: session and sign-in

- [ ] 8.1 `useSession` in `src/shared/hooks/` (401 → `null`), 401 handling in the query client, `routes.me()` etc. in the route builder, `features/auth/api`; verify hook tests: signed-in, signed-out (no error), 401 elsewhere invalidates the session.
- [ ] 8.2 `<RequireSession>` and `<RequireRole>` with redirect to `/sign-in?returnTo=` and a "not allowed" page; verify tests: "Deep link survives sign-in" (redirect carries the path), "Non-admin does not see the Users screen".
- [ ] 8.3 `/sign-in` screen (feature UI + container + route): Google button navigating to `/api/auth/google?returnTo=`, error message per `?error=` code (cancelled, expired, unverified, failed) with message IDs; verify snapshot per state and behaviour tests named after "Google account without a verified email is refused" and "Stale sign-in is refused" (message shown), and check layout at 360 px in Storybook or Playwright MCP.
- [ ] 8.4 `AccountMenu` in `RootLayout`: "Sign in" when signed out; avatar, name, role tag, "Users" link (admin only), "Sign out" when signed in; sign-out mutation clears the query cache and goes to `/`; verify tests: "Signed-out visitor sees the sign-in option", "User signs out", the Users link only for admins, and layout at 360 px.

## 9. Web: Users screen

- [ ] 9.1 `features/users/`: api functions, `userKeys`, `useUsers` and `useSetUserRole` hooks (view values in `lib/`, server error → message ID), Users list UI with role tag and `gm`/`player` select for non-admin rows, container and admin-gated lazy route `/admin/users`; verify hook tests (cache update after role change, `ADMIN_ROLE_MANAGED_BY_CONFIG` message), UI snapshot per state (loading, list, error), and behaviour tests "Admin opens the Users screen", "Admin promotes a player to GM".

## 10. System tests

- [ ] 10.1 `apps/e2e/fixtures/auth.ts`: `signIn(page | request, 'admin' | 'gm' | 'player1' | 'player2')` through the fake provider (`gm` promoted by `admin` through the API); verify the fixture works in both `phone` and `desktop` projects.
- [ ] 10.2 `tests/authentication/`: "Visitor signs in with Google" (`@smoke`), "Deep link survives sign-in", "Foreign return target is ignored", "User signs out", "Ended session cannot be reused" (api), "Request from another origin is refused" (api), "Google account without a verified email is refused"; verify `pnpm test:system` passes against the e2e stack.
- [ ] 10.3 `tests/user-roles/`: "Listed email signs in as admin", "Admin promotes a player to GM" (two contexts: the player's `/api/me` shows `gm` within a minute, awaited with `expect.poll`), "Non-admin cannot change roles" (api), "Non-admin does not see the Users screen"; verify `pnpm test:system` passes.

## 11. Integration check

- [ ] 11.1 Run `pnpm turbo run lint typecheck test test:e2e build`, `pnpm test:int`, `pnpm buf:lint`, `pnpm buf:breaking`, `pnpm env:check` and `pnpm test:system`; open http://localhost:8080 in a 360 px and a desktop browser, sign in as each test user, and find one sign-in trace (edge → gateway → identity → Postgres) in Grafana with no token or email in span attributes or logs.

## Workflow follow-up

- Propose `add-campaigns` (campaigns, invitation links, membership, campaign GM, vault attachment) next.
- Archive this change after review and merge.
