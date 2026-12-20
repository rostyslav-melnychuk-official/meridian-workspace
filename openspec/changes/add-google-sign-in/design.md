# Design

## Context

The walking skeleton is in place: `gateway` calls `identity.Ping` over gRPC, `identity` reads its own Postgres database, `edge` serves the SPA and proxies `/api/*` to `gateway`. There is no user, session or cookie handling anywhere, `packages/messaging` (outbox, relay) does not exist yet, and `service-kit` has `Clock`, `IdGenerator`, `DomainError` and `GrpcExceptionFilter` but no `TransactionRunner`.

ADR-008 already fixes the core of the approach: Google OAuth implemented in `identity`, server-side sessions, an `httpOnly` `SameSite=Lax` cookie set by the gateway, `ValidateSession` cached ~30 s in the gateway, the actor forwarded as gRPC metadata, and an `Origin` check for CSRF. This design keeps all of that and changes how the OAuth exchange reaches `identity` (Decision 1). Requirements are in `specs/authentication/spec.md`.

## Goals / Non-Goals

**Goals:**
- One sign-in flow that works the same with real Google and with the fake provider, so e2e exercises the real code path end to end.
- No credential in the browser except the opaque session cookie; nothing sensitive in logs.
- Leave clean seams for the administration change: a user record that permission grants can point at, and an `Actor` that can gain permissions (ADR-019).

**Non-Goals:**
- Permissions and admins (ADR-019, the `add-access-control` change). The `Actor` is `{ userId }` only; `x-user-permissions` is not sent yet.
- Kafka events from `identity` (no consumer yet, no `@meridian/messaging`).
- A shared session store or cross-instance cache invalidation (one gateway instance today).

## Decisions

### 1. The OAuth exchange runs behind gRPC, not behind an HTTP proxy (deviates from ADR-008)

The gateway serves `/api/auth/google` and `/api/auth/google/callback` itself and calls `identity` over gRPC:

1. `GET /api/auth/google?returnTo=/x` → gateway calls `StartSignIn(return_to, login_hint?)`. `identity` validates `return_to` (must start with `/`, not `//` or `/\`; otherwise `/`), creates a `sign_in_attempt` (random `state`, PKCE verifier, `return_to`, expires in 10 min) and returns the provider's authorization URL and the `state`. The gateway sets a short-lived cookie `meridian_sign_in` = `state` (`HttpOnly`, `SameSite=Lax`, `Path=/api/auth`, 10 min) and redirects (302) to the URL.
2. `GET /api/auth/google/callback?code&state` (or `?error=access_denied`) → the gateway checks that the `state` query equals the `meridian_sign_in` cookie (else `SIGN_IN_FAILED`), clears that cookie, and calls `CompleteSignIn(state, code)`. `identity` consumes the attempt (single use, not expired, else `SIGN_IN_EXPIRED`), exchanges the code with PKCE, reads the ID token claims (`sub`, `email`, `email_verified`, `name`, `picture`), refuses unverified emails (`EMAIL_NOT_VERIFIED`), upserts the user by Google `sub`, creates a session and returns the session token, its expiry and `return_to`.
3. The gateway sets the session cookie and redirects to `return_to`. Any failure redirects to `/sign-in?error=<CODE>` (the SPA shows a message per code), never a JSON error page.

**Why:** the browser→gateway, gateway→service-over-gRPC rule holds for every request, the gateway is the only place that touches cookies (as ADR-008 wants), `identity` needs no public HTTP routes, and the whole flow appears as one trace. **Alternative:** ADR-008's HTTP proxy to `identity` with `passport-google-oauth20`. Rejected: Passport is built around Express sessions and redirects, so `identity` would have to set or hand over cookies through the proxy, and the gateway would carry a second, non-gRPC path to a service. `identity`'s adapter uses `openid-client` for discovery, PKCE, code exchange and ID token validation.

### 2. Sessions: opaque random token, stored hashed, sliding 30 days

- Token: 32 random bytes, base64url. Only `sha256(token)` is stored, so a database dump cannot be replayed. No signing secret is needed, so `SESSION_SECRET` (ADR-014) is dropped.
- `ValidateSession(token)` returns the user (id, display name, email, avatar). It refuses expired or unknown sessions with `UNAUTHENTICATED` / `NOT_AUTHENTICATED`. It extends `expires_at` to now + 30 days, but writes at most once per hour per session, so most validations are a single read.
- Sign-out: `SignOut(token)` deletes the session. The gateway also drops it from its cache, so a replay on the same instance fails at once.
- Cookie: name `meridian_session`, `HttpOnly`, `SameSite=Lax`, `Path=/`, `Max-Age` 30 days (refreshed when the gateway sees a new expiry), `Secure` from config (`SESSION_COOKIE_SECURE`, default `true`; `false` only in the dev/e2e compose, because WebKit refuses `Secure` cookies on `http://localhost`, which the e2e `phone` project uses).
- Expired sessions and attempts are deleted lazily: a user's expired sessions on their sign-in, and expired attempts when a sign-in starts. No scheduler.

### 3. Data and ownership (all owned by `identity`)

| Table | Columns (snake_case, `created_at`/`updated_at` timestamptz) | Notes |
|---|---|---|
| `user` | `id` uuid (v7), `google_subject` unique, `email`, `display_name`, `avatar_url` null, `last_signed_in_at` | Keyed by Google `sub`, so an email change at Google keeps the account. `email` indexed, not unique. Permission grants (ADR-019) go in their own table in `add-access-control`. |
| `session` | `id` uuid, `token_hash` unique, `user_id` → `user` (cascade), `expires_at`, `last_used_at` | |
| `sign_in_attempt` | `state` pk, `code_verifier`, `return_to`, `expires_at` | Deleted when consumed. |

The `ping` table is dropped (its schema comment asks for this). `IdentityService.Ping` stays (gateway `/api/ping`, e2e `ping.api.spec.ts`) and runs `SELECT 1` through Prisma, so it still proves identity reaches its database.

Sign-in completion writes several rows (upsert user, insert session, delete attempt). They run in one Prisma interactive transaction inside the Prisma adapter behind one port method (`SignInStore.completeSignIn(...)`), not through a general `TransactionRunner`; that port arrives in `service-kit` with the outbox in a later change.

**Permissions:** none in this change beyond "signed in or not". `identity` decides whether a session is valid; the gateway only asks.

### 4. ADR-008 / ADR-014 updates (part of this change)

- **ADR-008:** open registration with Google (verified email); the OAuth exchange runs via `StartSignIn` / `CompleteSignIn` gRPC with `openid-client`, not Passport behind an HTTP proxy; `identity` exposes no public HTTP routes; sessions stored hashed with 30-day sliding expiry. Authorization is already replaced by ADR-019.
- **ADR-014:** drop `SESSION_SECRET`; add the Google client and OAuth provider settings.

### 5. Contracts

**gRPC** `meridian.identity.v1.IdentityService` (all additive, nothing breaking; `buf breaking` passes). All four are internal, called by the gateway only, and need no actor:

| RPC | Errors (`meridian-error-code`) |
|---|---|
| `StartSignIn(return_to, login_hint?) → (authorization_url, state)` | — |
| `CompleteSignIn(state, code) → (session_token, expires_at, return_to, user)` | `SIGN_IN_EXPIRED` (precondition), `SIGN_IN_FAILED` (unauthenticated), `EMAIL_NOT_VERIFIED` (forbidden) |
| `ValidateSession(session_token) → (user, expires_at)` | `NOT_AUTHENTICATED` (unauthenticated) |
| `SignOut(session_token) → ()` | idempotent, no error for unknown tokens |

`User` message: `id`, `display_name`, `email`, `avatar_url` (optional), `last_signed_in_at`; `add-access-control` adds `permissions` as a new field. Session tokens and OAuth codes are never logged or recorded on spans.

**REST** (schemas in `packages/api-schemas/src/auth.ts`):

| Route | Auth | Response |
|---|---|---|
| `GET /api/auth/google?returnTo=&as=` | none | 302 to provider (`as` only honoured by the fake provider) |
| `GET /api/auth/google/callback` | sign-in cookie | 302 to `returnTo` or `/sign-in?error=CODE` |
| `POST /api/auth/logout` | session (none is fine: just clears) | 204 |
| `GET /api/me` | session | 200 `MeResponse` / 401 `NOT_AUTHENTICATED` |

**Ports** in `identity`: `OAuthProvider` (`authorizationUrl(state, verifier, loginHint?)`, `exchange(code, verifier) → GoogleProfile`; adapters Google/OIDC and fake), `UserRepository`, `SessionRepository`, `SignInStore`, `TokenGenerator` (random token + hash; fake in tests). `Clock` and `IdGenerator` from `service-kit`. **Gateway:** `IdentityClient` grows the new calls; `SessionCache` (in-memory TTL map, bounded).

**Kafka:** none in this change.

### 6. Gateway mechanics

- `SessionGuard` (global, opt-out with `@Public()` for `ping` and `auth/*`): reads `meridian_session`, looks up the cache (30 s TTL, keyed by token hash, never the raw token), otherwise calls `ValidateSession`, attaches the `Actor` `{ userId }`. `@CurrentActor()` param decorator. The `IdentityClient` adapter sends `x-user-id` on calls that need an actor (none yet in `identity`; ready for later services).
- `OriginGuard` on `POST/PUT/PATCH/DELETE` under `/api`: `Origin` must equal `PUBLIC_ORIGIN` (new gateway env), else 403 `ORIGIN_NOT_ALLOWED`. A missing `Origin` on these methods is also refused (browsers send it on same-origin `fetch` POSTs).
- `identity` gets its own `OAUTH_REDIRECT_URL` (full callback URL, e.g. `http://localhost:8080/api/auth/google/callback`) so it doesn't depend on gateway config.
- The Vite dev server (`:5173`) proxies `/api` with `changeOrigin` and rewrites the `Origin` header to `http://localhost:8080`, so local dev passes the check without widening production config.

### 7. Fake OAuth provider

`OAUTH_PROVIDER=google|fake` in `identity` (default `google`); the env schema refuses `fake` when `NODE_ENV=production`. `StartSignIn` takes an optional `login_hint`, which the gateway fills from `?as=`; the Google adapter passes it on as Google's `login_hint`, which is harmless. With `fake`, the authorization URL points straight back at `OAUTH_REDIRECT_URL` with `code=fake:<login_hint or player1>` and the `state`, so the browser never leaves the app. `exchange` turns `fake:<name>` into a verified profile `<name>@test.meridian.local` with `sub = fake-<name>`; `fake:unverified-<name>` yields an unverified email so the refusal path is testable. The e2e compose sets `OAUTH_PROVIDER=fake`. `apps/e2e/fixtures/auth.ts` signs in as `player1`, `player2` (the administration change adds `admin` and `gm`).

### 8. Web

- `src/shared/hooks/useSession.ts` (`['session']` query on `GET /api/me`, 401 → `null`); global 401 handling in the query client invalidates `['session']`.
- `features/auth/`: `/sign-in` screen (Google button, error message per `?error=` code), `<RequireSession>` route wrapper, `AccountMenu` container in `RootLayout` (avatar and name, "Account", "Sign out"; "Sign in" when signed out), `/account` page (display name, email, avatar) behind `<RequireSession>`.
- **Screens on a phone at the table:** sign-in, the account menu and the Account page; all must work at 360 px.
- `@meridian/ui`: an `Avatar` (image with initials fallback) and a `DropdownMenu` (shadcn on Radix) if the kit lacks them, each with stories and story tests.

### 9. Skills that apply

`backend-architecture`, `backend-grpc-endpoint`, `backend-persistence`, `backend-infra-adapter`, `backend-gateway-endpoint`, `backend-testing`; `frontend-architecture`, `frontend-data`, `frontend-ui-kit`, `frontend-testing`; `e2e-testing`. Not `backend-events` or `frontend-forms` (no forms).

## Risks / Trade-offs

- [Sign-out isn't seen by other gateway instances for up to 30 s] → acceptable today (one instance).
- [Anyone can register, so strangers can create accounts] → an account grants nothing yet. The administration change decides who gets any rights; strangers stay plain users.
- [`Secure` off in dev/e2e] → only through `SESSION_COOKIE_SECURE=false` in the dev compose; the default is `true`.
- [Fake provider shipped in the production image] → refused by the env schema when `NODE_ENV=production` (`NODE_ENV` defaults to `production`), and covered by a test.
- [Google profile changes] → the account is keyed by `sub`, so email changes don't split accounts.
- [Users created before `identity` publishes events will be missing from future consumers' copies] → the change that adds `identity.user.v1` backfills by writing an outbox row for every existing user in its migration.

## Migration Plan

- New Prisma migration in `identity`: create `user`, `session`, `sign_in_attempt`; drop `ping`. Runs as the existing `identity-migrate` one-shot job. No data to migrate.
- Rollback: revert the images; undo with a new forward migration (Prisma has no down migrations), safe because the tables hold only re-creatable data at this stage.
- Before production (issue #7): create the Google OAuth client with redirect URIs `https://<domain>/api/auth/google/callback` and `http://localhost:8080/api/auth/google/callback`, and set `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`, `OAUTH_REDIRECT_URL` and `PUBLIC_ORIGIN` in the TrueNAS app env.

## Open Questions

- Exact session length (30 days) and the hourly write throttle can be tuned later without changing the approach.
