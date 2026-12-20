# Proposal

## Why

Nothing in Meridian knows who is using it yet: every phase 1 feature (sheets, assignments, history, the GM's live view) needs a signed-in person with a role. The GM also wants the app to host more than one campaign later, so sign-up must be open to every player, while the power to run campaigns is granted by an admin instead of being fixed in config.

## What Changes

Phase 1 (character management). Services: `identity`, `gateway`, `web`, plus `apps/e2e` and the dev compose stack.

- **Free sign-up with Google.** Anyone with a Google account (verified email) can sign in. The first sign-in creates the user; later sign-ins update their name and avatar from Google.
- **Server-side sessions.** `identity` creates and validates sessions; the `gateway` keeps the session id in an `httpOnly`, `SameSite=Lax` cookie. Sign-out ends the session. No tokens in the browser.
- **Site-wide roles: `player`, `gm`, `admin`.** Every new user is a `player`. Admins come from a new `ADMIN_EMAILS` setting (the bootstrap: someone must be able to promote the first GM). An admin promotes a user to `gm` or demotes them back to `player` from an admin screen. A role change takes effect without signing in again.
- **Current user API and screens.** `GET /api/me`, a sign-in screen, an account menu with sign-out in the page frame, route guards that send signed-out visitors to sign-in and back, and an admin "Users" screen.
- **Fake OAuth provider** for local development and `apps/e2e` (test users without Google), refused when `NODE_ENV=production`.
- **ADR updates.** ADR-008: open registration, the three roles and `ADMIN_EMAILS` replace "`gm` from `GM_EMAILS`, otherwise `player`"; the OAuth exchange runs behind gRPC instead of an HTTP proxy to `identity`. ADR-002: `identity` owns site-wide roles; campaign-level roles are left to the campaigns change. ADR-014: `GM_EMAILS` and `SESSION_SECRET` are replaced by `ADMIN_EMAILS`.
- The walking-skeleton `ping` table in `identity` is dropped now that real tables exist (its schema comment asks for this); `/api/ping` keeps working.

### Out of scope

- **Campaigns** (next change, `add-campaigns`): creating campaigns (a `gm` power this change only grants), invitation links, campaign membership, GM vs player inside a campaign, and attaching a wiki vault to a campaign (which also revisits the phase 2 "one vault" assumption).
- **Kafka events from `identity`** (`identity.user.v1`). No consumer exists yet and `@meridian/messaging` (outbox, relay) is not built. They arrive with their first consumer, which also backfills users created before then.
- Character sheets and every permission on them.
- Other sign-in methods (email/password, other OAuth providers), account deletion, banning users, editing one's own profile in the app.
- Production deploy and the real Google OAuth client for the public domain (issue #7); this change works with the fake provider and a local Google client.

## Capabilities

### New Capabilities
- `authentication`: signing in with Google (open registration), sessions, the current user, signing out, and returning to the page the visitor came from.
- `user-roles`: the site-wide roles `player`, `gm` and `admin`, how admins are designated, and how an admin promotes and demotes GMs.

### Modified Capabilities

None (no specs exist yet).

## Impact

- **proto:** `meridian.identity.v1.IdentityService` gains sign-in, session, and user-role RPCs (additive; `v1` stays compatible).
- **identity:** new `users` module (domain, use cases, Prisma `user`, `session`, `sign_in_attempt` tables, migration), `OAuthProvider` port with Google and fake adapters, env `ADMIN_EMAILS`, Google client settings, OAuth provider choice. Drops the `ping` table.
- **gateway:** auth routes, `SessionGuard`, `@RequireRole`, `@CurrentActor`, session cache, `Origin` check, cookie handling, users endpoints; env `PUBLIC_ORIGIN`, cookie settings.
- **api-schemas:** `me`, `users`, auth error codes.
- **web:** session hook, sign-in screen, account menu, route guards, admin Users screen; message IDs.
- **ui (`@meridian/ui`):** possibly an avatar and a menu component, with stories.
- **e2e:** sign-in fixture via the fake provider, authentication and roles flows; compose `e2e` profile configures the fake provider and test admin.
- **docs:** ADR-002, ADR-008, ADR-014; `docs/env.md` and `.env.example` regenerated; `CLAUDE.md` wording on roles.
- **New dependencies:** an OAuth/OIDC client library in `identity` (in place of `passport-google-oauth20`), `cookie-parser` (or equivalent) in `gateway`.
