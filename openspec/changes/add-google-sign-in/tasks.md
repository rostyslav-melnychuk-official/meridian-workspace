# Tasks

## 1. Decisions and contracts

- [ ] 1.1 Update ADR-008 and ADR-014 in `docs/architecture-decisions.md` as listed in design §4 (role bullets marked as pending the administration change); update `backend-gateway-endpoint` §3 (OAuth via gRPC, not proxied) and `e2e-testing` (fake sign-in users); verify no remaining mention of `SESSION_SECRET` or `passport-google-oauth20` (`grep -rn` over `docs/ CLAUDE.md .claude/skills`).
- [ ] 1.2 Extend `proto/meridian/identity/v1/identity_service.proto` with `StartSignIn`, `CompleteSignIn`, `ValidateSession`, `SignOut` and the `User` message, each documented as internal with its error codes (design §5); verify `pnpm buf:lint`, `pnpm buf:breaking` and `pnpm generate` pass.
- [ ] 1.3 Add `packages/api-schemas/src/auth.ts` (`MeResponse` with `.meta({ id: 'Me' })`, sign-in error codes) and export it; verify `pnpm --filter @meridian/api-schemas typecheck` and a schema unit test (avatar optional, email required) pass.

## 2. identity: domain and use cases

- [ ] 2.1 Create `modules/users/domain/`: `User` entity (refresh profile from Google), `GoogleProfile`, `ReturnTo` (safe in-app path) and `DomainError`s (`EMAIL_NOT_VERIFIED`, `SIGN_IN_EXPIRED`, `SIGN_IN_FAILED`, `NOT_AUTHENTICATED`); add the `backendLayers()` lint rule for the new folders; verify unit tests for `ReturnTo` (`https://evil.example/`, `//evil.example/`, `/\evil` → `/`; `/account` kept) and profile refresh.
- [ ] 2.2 Define ports in `modules/users/application/ports/` (`OAuthProvider`, `UserRepository`, `SessionRepository`, `SignInStore`, `TokenGenerator`) with in-memory fakes in `__fakes__/` and contract suites in `__contracts__/`; verify the contract suites pass against the fakes.
- [ ] 2.3 Implement `StartSignInUseCase` and `CompleteSignInUseCase` (attempt single-use and 10-minute expiry, verified email only, upsert by Google subject with profile refresh, session creation) with `FixedClock`; verify unit tests named after the scenarios "First sign-in creates an account", "Returning user keeps their account", "Google account without a verified email is refused", "Stale sign-in is refused", plus a reused state refused.
- [ ] 2.4 Implement `ValidateSessionUseCase` (sliding 30 days, at most one write per hour) and `SignOutUseCase` (idempotent); verify unit tests "Session is extended by use", "Unused session expires", "Ended session cannot be reused", and no write when the last extension was under an hour ago.

## 3. identity: adapters and configuration

- [ ] 3.1 Prisma schema and migration: `user`, `session`, `sign_in_attempt`, drop `ping` (backend-persistence conventions); switch `PingRepository` to `SELECT 1`; verify `prisma migrate dev` applies cleanly and the existing ping integration test still passes.
- [ ] 3.2 Prisma adapters `PrismaUserRepository`, `PrismaSessionRepository`, `PrismaSignInStore` (completion in one interactive transaction); verify the port contract suites pass against Postgres in Testcontainers (`pnpm test:int`), including the unique `google_subject` and rollback when the session insert fails.
- [ ] 3.3 `CryptoTokenGenerator` (32 random bytes base64url, sha256 hash) and `FakeOAuthProvider` (`fake:<name>`, `fake:unverified-<name>`); verify unit tests and that both pass the `TokenGenerator` / `OAuthProvider` contract suites.
- [ ] 3.4 `GoogleOAuthProvider` with `openid-client` (discovery, PKCE, code exchange, ID token claims, `login_hint`), translating library errors to `SIGN_IN_FAILED`; verify unit tests against a stubbed OIDC issuer (no network) for success, denied consent and an invalid code.
- [ ] 3.5 identity env and wiring: `OAUTH_PROVIDER` (`fake` refused when `NODE_ENV=production`), `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET` (secret), `OAUTH_REDIRECT_URL`; `OAuthModule.forRootAsync` choosing the adapter in `app.module.ts`; verify an env test "Production refuses the fake provider", then run `pnpm env:generate` and confirm `pnpm env:check` passes.

## 4. identity: gRPC entry points

- [ ] 4.1 `UsersGrpcController` for the four RPCs with proto ↔ domain mappers; tokens and codes never logged or recorded on spans; verify mapper unit tests and an in-process e2e test (`test/identity.e2e-spec.ts`, fake provider, Testcontainers Postgres) covering sign-in → validate → sign-out and the error codes in `meridian-error-code`.

## 5. gateway

- [ ] 5.1 Extend `IdentityClient` / `GrpcIdentityClient` and mappers with the four calls; verify mapper unit tests including error translation.
- [ ] 5.2 Gateway env (`PUBLIC_ORIGIN`, `SESSION_COOKIE_SECURE`), cookie parsing, `SessionCache` (30 s TTL, bounded, keyed by token hash), global `SessionGuard` with `@Public()`, `@CurrentActor()`; mark `ping` public; verify unit tests for the cache and guard, `pnpm env:generate` / `env:check`, and a gateway e2e test "Requests without a valid session are rejected".
- [ ] 5.3 `OriginGuard` for state-changing methods under `/api`; verify a gateway e2e test "Request from another origin is refused" (and a missing `Origin` refused).
- [ ] 5.4 Auth controller: `GET /api/auth/google` (sign-in cookie, redirect), `GET /api/auth/google/callback` (state check, session cookie, redirect to `returnTo` or `/sign-in?error=CODE`), `POST /api/auth/logout` (clears cookie and cache entry), `GET /api/me`; verify gateway e2e tests with a faked `IdentityClient`: "Session cookie is set on sign-in" (cookie attributes, no token in body or URL), "Callback from another browser is refused", "Visitor cancels Google's consent screen", "Signed-in user reads their profile", and that `/api/docs-json` lists the new routes.

## 6. Dev stack

- [ ] 6.1 Compose: identity `OAUTH_PROVIDER: fake`, `OAUTH_REDIRECT_URL: http://localhost:8080/api/auth/google/callback`; gateway `PUBLIC_ORIGIN: http://localhost:8080`, `SESSION_COOKIE_SECURE: "false"`; document in `docs/` how to switch to a real local Google client; verify `pnpm env:check` and that `pnpm stack --profile e2e up -d --build --wait` comes up healthy.
- [ ] 6.2 Vite dev proxy rewrites `Origin` to `http://localhost:8080`; MSW handlers for `/api/me` and logout for `dev:mock`; verify `pnpm --filter @meridian/web dev` against the stack can sign in and out (manual check) and `dev:mock` renders a signed-in user.

## 7. UI kit

- [ ] 7.1 Add `Avatar` (image with initials fallback, Cyrillic initials) and `DropdownMenu` (shadcn on Radix) to `@meridian/ui` if missing, themed per `frontend-ui-kit`; verify their stories pass the story tests (axe) and update visual baselines locally (`test:visual:update`).

## 8. Web

- [ ] 8.1 `useSession` in `src/shared/hooks/` (401 → `null`), 401 handling in the query client, `routes.me()` in the route builder, `features/auth/api`; verify hook tests: signed in, signed out (no error), a 401 elsewhere invalidates the session.
- [ ] 8.2 `<RequireSession>` redirecting to `/sign-in?returnTo=<path>`; verify a test "Deep link survives sign-in" (the redirect carries the path).
- [ ] 8.3 `/sign-in` screen (feature UI + container + lazy route): Google button navigating to `/api/auth/google?returnTo=`, a message per `?error=` code (cancelled, expired, unverified, failed) via message IDs; verify a snapshot per state and behaviour tests named "Google account without a verified email is refused" and "Stale sign-in is refused" (message shown); check the layout at 360 px.
- [ ] 8.4 `AccountMenu` in `RootLayout` ("Sign in" when signed out; avatar, name, "Account" and "Sign out" when signed in; sign-out clears the query cache and goes to `/`) and the `/account` page behind `<RequireSession>`; verify tests "Signed-out visitor sees the sign-in option", "User signs out", "Signed-in user opens the Account page"; check the layout at 360 px.

## 9. System tests

- [ ] 9.1 `apps/e2e/fixtures/auth.ts`: `signIn(page | request, 'player1' | 'player2')` through the fake provider; verify it works in the `phone` and `desktop` projects.
- [ ] 9.2 `tests/authentication/`: "Visitor signs in with Google" (`@smoke`), "Deep link survives sign-in", "Foreign return target is ignored", "User signs out", "Google account without a verified email is refused", "Ended session cannot be reused" (api), "Request from another origin is refused" (api); verify `pnpm test:system` passes against the e2e stack.

## 10. Integration check

- [ ] 10.1 Run `pnpm turbo run lint typecheck test test:e2e build`, `pnpm test:int`, `pnpm buf:lint`, `pnpm buf:breaking`, `pnpm env:check` and `pnpm test:system`; open http://localhost:8080 at 360 px and on desktop, sign in and out, and find one sign-in trace (edge → gateway → identity → Postgres) in Grafana with no token or email in span attributes or logs.

## Workflow follow-up

- Propose the administration change next (roles, how the admin is designated).
- Archive this change after review and merge.
