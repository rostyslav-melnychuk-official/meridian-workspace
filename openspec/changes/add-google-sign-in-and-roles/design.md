# Design

## Context

The walking skeleton is in place: `gateway` calls `identity.Ping` over gRPC, `identity` reads its own Postgres database, `edge` serves the SPA and proxies `/api/*` to `gateway`. There is no user, session or cookie handling anywhere, `packages/messaging` (outbox, relay) does not exist yet, and `service-kit` has `Clock`, `IdGenerator`, `DomainError` and `GrpcExceptionFilter` but no `TransactionRunner`.

ADR-008 already fixes the core of the approach: Google OAuth implemented in `identity`, server-side sessions, an `httpOnly` `SameSite=Lax` cookie set by the gateway, `ValidateSession` cached ~30 s in the gateway, `x-user-id` / `x-user-role` forwarded as gRPC metadata, and an `Origin` check for CSRF. This design keeps all of that and changes two things (see Decisions 1 and 5). Requirements are in `specs/authentication/spec.md` and `specs/user-roles/spec.md`.

## Goals / Non-Goals

**Goals:**
- One sign-in flow that works the same with real Google and with the fake provider, so e2e exercises the real code path end to end.
- Role changes visible within the gateway cache window (~30 s) without signing in again.
- No credential in the browser except the opaque session cookie; nothing sensitive in logs.

**Non-Goals:**
- Per-campaign roles and invitations (next change, `add-campaigns`). Site-wide `gm` is only stored and returned here.
- Kafka events from `identity` (no consumer yet, no `@meridian/messaging`).
- A shared session store or cross-instance cache invalidation (one gateway instance today).

## Decisions

### 1. The OAuth exchange runs behind gRPC, not behind an HTTP proxy (deviates from ADR-008)

The gateway serves `/api/auth/google` and `/api/auth/google/callback` itself and calls `identity` over gRPC:

1. `GET /api/auth/google?returnTo=/x` → gateway calls `StartSignIn(return_to)`. `identity` validates `return_to` (must start with `/`, not `//` or `/\`; otherwise `/`), creates a `sign_in_attempt` (random `state`, PKCE verifier, `return_to`, expires in 10 min) and returns the provider's authorization URL and the `state`. The gateway sets a short-lived cookie `meridian_sign_in` = `state` (`HttpOnly`, `SameSite=Lax`, `Path=/api/auth`, 10 min) and redirects (302) to the URL.
2. `GET /api/auth/google/callback?code&state` (or `?error=access_denied`) → the gateway checks that the `state` query equals the `meridian_sign_in` cookie (else `SIGN_IN_FAILED`), clears that cookie, and calls `CompleteSignIn(state, code)`. `identity` consumes the attempt (single use, not expired, else `SIGN_IN_EXPIRED`), exchanges the code with PKCE, reads the ID token claims (`sub`, `email`, `email_verified`, `name`, `picture`), refuses unverified emails (`EMAIL_NOT_VERIFIED`), upserts the user by Google `sub`, applies the `ADMIN_EMAILS` rule (Decision 4), creates a session and returns the session token, its expiry and `return_to`.
3. The gateway sets the session cookie and redirects to `return_to`. Any failure redirects to `/sign-in?error=<CODE>` (the SPA shows a message per code), never a JSON error page.

**Why:** the browser→gateway, gateway→service-over-gRPC rule holds for every request, the gateway is the only place that touches cookies (as ADR-008 wants), `identity` needs no public HTTP routes, and the whole flow appears as one trace. **Alternative:** ADR-008's HTTP proxy to `identity` with `passport-google-oauth20`. Rejected: Passport is built around Express sessions and redirects, so `identity` would have to set or hand over cookies through the proxy, and the gateway would carry a second, non-gRPC path to a service. `identity`'s adapter uses an OIDC client library (`openid-client`) for discovery, PKCE, code exchange and ID token validation.

### 2. Sessions: opaque random token, stored hashed, sliding 30 days

- Token: 32 random bytes, base64url. Only `sha256(token)` is stored, so a database dump cannot be replayed. No signing secret is needed, so `SESSION_SECRET` (ADR-014) is dropped.
- `ValidateSession(token)` returns the user (id, role, display name, email, avatar). It refuses expired or unknown sessions with `UNAUTHENTICATED` / `NOT_AUTHENTICATED`. It extends `expires_at` to now + 30 days, but writes at most once per hour per session, so most validations are a single read.
- Sign-out: `SignOut(token)` deletes the session. The gateway also drops it from its cache, so a replay on the same instance fails at once (the spec's replay scenario).
- Cookie: name `meridian_session`, `HttpOnly`, `SameSite=Lax`, `Path=/`, `Max-Age` 30 days (refreshed when the gateway sees a new expiry), `Secure` from config (`SESSION_COOKIE_SECURE`, default `true`; `false` only in the dev/e2e compose, because WebKit refuses `Secure` cookies on `http://localhost`, which the e2e `phone` project uses).
- Expired sessions and attempts are deleted lazily: on sign-in for that user, and by a cheap delete of expired rows when a sign-in starts. No scheduler.

### 3. Data and ownership (all owned by `identity`)

| Table | Columns (snake_case, `created_at`/`updated_at` timestamptz) | Notes |
|---|---|---|
| `user` | `id` uuid (v7), `google_subject` unique, `email`, `display_name`, `avatar_url` null, `role` enum `player`/`gm`/`admin`, `last_signed_in_at` | Keyed by Google `sub`, so an email change at Google keeps the account. `email` indexed, not unique. |
| `session` | `id` uuid, `token_hash` unique, `user_id` → `user` (cascade), `expires_at`, `last_used_at` | |
| `sign_in_attempt` | `state` pk, `code_verifier`, `return_to`, `expires_at` | Deleted when consumed. |

The `ping` table is dropped (its schema comment asks for this). `IdentityService.Ping` stays (gateway `/api/ping`, e2e `ping.api.spec.ts`) and runs `SELECT 1` through Prisma, so it still proves identity reaches its database.

The sign-in completion writes several rows (upsert user, insert session, delete attempt). They run in one Prisma interactive transaction inside the Prisma adapter behind one port method (`SignInStore.completeSignIn(...)`), not through a general `TransactionRunner`; that port arrives in `service-kit` with the outbox in a later change.

### 4. Roles

- Domain: `Role = 'player' | 'gm' | 'admin'`; `RolePolicy.roleOnSignIn(currentRole | null, email, adminEmails)`: listed → `admin`; not listed and currently `admin` → `player`; otherwise unchanged (new user → `player`). `RolePolicy.assertCanSetRole(actor, target, newRole)`: actor must be `admin` (`ADMIN_ROLE_REQUIRED`, forbidden); target must not be `admin` (`ADMIN_ROLE_MANAGED_BY_CONFIG`, conflict); `newRole` is `gm` or `player` (validated at the edge, `VALIDATION_FAILED`).
- `ADMIN_EMAILS`: comma-separated, trimmed, compared lower-case; may be empty. Not a secret, but treated as personal data (not logged).
- **Who enforces:** `identity` (the owner of roles) enforces `ListUsers` and `SetUserRole`. It loads the actor's role from its own database by `x-user-id` rather than trusting `x-user-role`, so a just-demoted admin can't act during the gateway's cache window. The gateway adds a coarse `@RequireRole('admin')` on the users routes only to fail fast; it is not the enforcement point.
- Role changes take effect through the gateway's ~30 s session cache (spec says "within one minute").

### 5. ADR-002 / ADR-008 / ADR-014 updates (part of this change)

- **ADR-008:** open registration with Google (verified email); roles `player` / `gm` / `admin`; `ADMIN_EMAILS` replaces `GM_EMAILS`; `gm` is granted by an admin in the app; the OAuth exchange runs via `StartSignIn` / `CompleteSignIn` gRPC with `openid-client`, not Passport behind an HTTP proxy; `identity` exposes no public HTTP routes; sessions stored hashed with 30-day sliding expiry. Note that "the GM" in character permissions becomes "the campaign's GM" in `add-campaigns`.
- **ADR-002:** `identity` owns site-wide roles; campaign membership and campaign roles are owned by the service chosen in `add-campaigns`.
- **ADR-014:** replace `GM_EMAILS` and `SESSION_SECRET` with `ADMIN_EMAILS`; add the Google client and OAuth provider settings.
- `CLAUDE.md`: the "Authorization" rule and the roles sentence in "Project" are updated to match.

### 6. Contracts

**gRPC** `meridian.identity.v1.IdentityService` (all additive, nothing breaking; `buf breaking` passes):

| RPC | Actor | Errors (`meridian-error-code`) |
|---|---|---|
| `StartSignIn(return_to, login_hint?) → (authorization_url, state)` | none (internal, gateway only) | — |
| `CompleteSignIn(state, code) → (session_token, expires_at, return_to, user)` | none | `SIGN_IN_EXPIRED` (precondition), `SIGN_IN_FAILED` (unauthenticated), `EMAIL_NOT_VERIFIED` (forbidden) |
| `ValidateSession(session_token) → (user, expires_at)` | none | `NOT_AUTHENTICATED` (unauthenticated) |
| `SignOut(session_token) → ()` | none | idempotent, no error for unknown tokens |
| `ListUsers() → (repeated User)` | required | `ADMIN_ROLE_REQUIRED` |
| `SetUserRole(user_id, role) → (User)` | required | `ADMIN_ROLE_REQUIRED`, `ADMIN_ROLE_MANAGED_BY_CONFIG`, `USER_NOT_FOUND`, `INVALID_ROLE` |

`User` message: `id`, `display_name`, `email`, `avatar_url` (optional), `role` (enum `ROLE_UNSPECIFIED`, `ROLE_PLAYER`, `ROLE_GM`, `ROLE_ADMIN`), `last_signed_in_at`. Session tokens and OAuth codes are never logged (the gRPC logging/tracing must not record request bodies of these RPCs).

**REST** (schemas in `packages/api-schemas`: `auth.ts`, `users.ts`):

| Route | Auth | Response |
|---|---|---|
| `GET /api/auth/google?returnTo=` | none | 302 to provider |
| `GET /api/auth/google/callback` | sign-in cookie | 302 to `returnTo` or `/sign-in?error=CODE` |
| `POST /api/auth/logout` | session (no 401 if missing: just clears) | 204 |
| `GET /api/me` | session | 200 `MeResponse` / 401 `NOT_AUTHENTICATED` |
| `GET /api/users` | session, admin | 200 `UserListResponse` |
| `PUT /api/users/:id/role` | session, admin | 200 `UserResponse`; body `{ role: 'gm' \| 'player' }` |

**Ports** (in `identity`): `OAuthProvider` (`authorizationUrl(state, verifier)`, `exchange(code, verifier) → GoogleProfile`; adapters Google/OIDC and fake), `UserRepository`, `SessionRepository`, `SignInStore`, `TokenGenerator` (random token + hash; fake in tests). `Clock` and `IdGenerator` from `service-kit`. **Gateway:** `IdentityClient` grows the new calls; `SessionCache` (in-memory TTL map, max entries bounded).

**Kafka:** none in this change.

### 7. Gateway mechanics

- `SessionGuard` (global, opt-out with `@Public()` for `ping`, `auth/*`): reads `meridian_session`, looks up the cache (30 s TTL, keyed by token hash, never by raw token), otherwise calls `ValidateSession`, attaches the `Actor` `{ userId, role }` to the request. `@CurrentActor()` param decorator. The `IdentityClient` adapter adds `x-user-id` / `x-user-role` to calls that need an actor.
- `OriginGuard` middleware on `POST/PUT/PATCH/DELETE` under `/api`: `Origin` must equal `PUBLIC_ORIGIN` (new gateway env), else 403 `ORIGIN_NOT_ALLOWED`. A missing `Origin` on these methods is also refused (all supported browsers send it on same-origin `fetch` POSTs).
- `PUBLIC_ORIGIN` (e.g. `http://localhost:8080` in compose, `https://<domain>` in production) is also what `identity` needs for the redirect URI: `identity` gets its own `OAUTH_REDIRECT_URL` (full callback URL) so it doesn't depend on gateway config.
- Vite dev server (`:5173`) proxies `/api` with `changeOrigin` and rewrites the `Origin` header to `http://localhost:8080`, so local dev passes the check without widening production config.

### 8. Fake OAuth provider

`OAUTH_PROVIDER=google|fake` in `identity` (default `google`); the env schema refuses `fake` when `NODE_ENV=production`. `StartSignIn` takes an optional `login_hint`, which the gateway fills from `?as=` (`/api/auth/google?as=player1&returnTo=/`); the Google adapter passes it on as Google's `login_hint`, which is harmless. With `fake`, the authorization URL points straight back at `OAUTH_REDIRECT_URL` with `code=fake:<login_hint or player1>` and the `state`, so the browser never leaves the app. `exchange` turns `fake:<name>` into a verified profile `<name>@test.meridian.local` with `sub = fake-<name>`; `fake:unverified-<name>` yields an unverified email so the refusal path is testable. The e2e compose sets `OAUTH_PROVIDER=fake` and `ADMIN_EMAILS=admin@test.meridian.local`. `apps/e2e/fixtures/auth.ts` signs in as `admin`, `gm` (promoted via the API by `admin` in the fixture), `player1`, `player2`.

### 9. Web

- `src/shared/hooks/useSession.ts` (`['session']` query on `GET /api/me`, 401 → `null`), global 401 handling in the query client invalidates `['session']`.
- `features/auth/`: `/sign-in` screen (Google button, error message per `?error=` code), `<RequireSession>` and `<RequireRole role="admin">` route wrappers, `AccountMenu` container in `RootLayout` (avatar, name, role tag, "Users" link for admins, "Sign out").
- `features/users/`: `/admin/users` screen: list with role tag and a `gm`/`player` select per non-admin row; mutation with server error mapping; no optimistic update (role changes are rare and must reflect the server).
- **Screens on a phone at the table:** sign-in and the account menu (must work at 360 px). The Users screen is a desktop-first admin screen but must still be usable at 360 px (stacked rows).
- `@meridian/ui`: an `Avatar` (image with initials fallback) and a `DropdownMenu` (shadcn on Radix) if the kit lacks them, each with stories and story tests.

### 10. Skills that apply

`backend-architecture`, `backend-grpc-endpoint`, `backend-persistence`, `backend-infra-adapter`, `backend-gateway-endpoint`, `backend-testing`; `frontend-architecture`, `frontend-data`, `frontend-forms` (role select), `frontend-ui-kit`, `frontend-testing`; `e2e-testing`. Not `backend-events`.

## Risks / Trade-offs

- [Role change or sign-out isn't seen by other gateway instances for up to 30 s] → acceptable today (one instance); the spec promises "within one minute". A shared cache or event-driven invalidation can come later.
- [Anyone can register, so strangers can create accounts] → accounts grant nothing beyond the public lore; campaign access will need an invitation (`add-campaigns`). Rate limiting sign-ups is left to Cloudflare for now.
- [`Secure` off in dev/e2e] → only through `SESSION_COOKIE_SECURE=false` in the dev compose; the default is `true` and production config never sets it.
- [Fake provider shipped in the production image] → refused by the env schema when `NODE_ENV=production` (`NODE_ENV` defaults to `production`), and covered by a test.
- [Google `email_verified` or profile changes] → account is keyed by `sub`, so email changes don't split accounts; admins are matched by the current email at each sign-in.
- [Users created before `identity` publishes events will be missing from future consumers' copies] → the change that adds `identity.user.v1` backfills by writing a `UserRegistered` outbox row for every existing user in its migration.

## Migration Plan

- New Prisma migration in `identity`: create `user`, `session`, `sign_in_attempt`; drop `ping`. Runs as the existing `identity-migrate` one-shot job. No data to migrate (no users exist).
- Rollback: revert the images; the migration's down path is a new forward migration (Prisma has no down migrations), which is safe because the tables hold only re-creatable data at this stage.
- Before production (issue #7): create the Google OAuth client with redirect URIs `https://<domain>/api/auth/google/callback` and `http://localhost:8080/api/auth/google/callback`, and set `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`, `OAUTH_REDIRECT_URL`, `ADMIN_EMAILS`, `PUBLIC_ORIGIN` in the TrueNAS app env.

## Open Questions

- Exact session length (30 days) and the hourly write throttle can be tuned later without changing the approach.
