# Proposal

## Why

Nothing in Meridian knows who is using it yet, and every later feature (administration, character sheets, campaigns) needs a signed-in person. This change does only that first step: sign in with Google, keep a record of the user in our own database, and keep them signed in.

## What Changes

Phase 1 (character management). Services: `identity`, `gateway`, `web`, plus `apps/e2e` and the dev compose stack.

- **Sign in with Google.** Anyone with a Google account whose email is verified can sign in. No invitation or approval.
- **User record in `identity`'s database.** The first sign-in creates the user (Google account id, email, display name, avatar); later sign-ins find the same user and refresh those fields from Google.
- **Server-side sessions.** `identity` creates and validates sessions; the `gateway` keeps the session id in an `httpOnly`, `SameSite=Lax` cookie. Sign-out ends the session. No tokens in the browser.
- **Current user.** `GET /api/me`, a sign-in screen, an account menu with sign-out in the page frame, an "Account" page that needs sign-in, and a route guard that sends signed-out visitors to sign-in and back.
- **Fake OAuth provider** for local development and `apps/e2e` (test users without Google), refused when `NODE_ENV=production`.
- **ADR updates.** ADR-008: the OAuth exchange runs behind gRPC instead of an HTTP proxy to `identity`, sessions are stored hashed. ADR-014: `SESSION_SECRET` is dropped. ADR-008's role rules stay as they are until the administration change decides them.
- The walking-skeleton `ping` table in `identity` is dropped now that a real table exists (its schema comment asks for this); `/api/ping` keeps working.

### Out of scope

- **Roles and administration** (next change): there is no role in this change, every signed-in user is the same kind of user. Who is the admin or GM, and how that is granted, is decided there.
- **Campaigns and invitation links** (a later change, if needed).
- **Kafka events from `identity`** (`identity.user.v1`). No consumer exists yet and `@meridian/messaging` is not built. They arrive with their first consumer, which also backfills users created before then.
- Other sign-in methods, account deletion, banning users, editing one's profile in the app.
- Production deploy and the real Google OAuth client for the public domain (issue #7). This change works with the fake provider and a local Google client.

## Capabilities

### New Capabilities
- `authentication`: signing in with Google, the user record it creates, sessions, the current user, signing out, and returning to the page the visitor came from.

### Modified Capabilities

None (no specs exist yet).

## Impact

- **proto:** `meridian.identity.v1.IdentityService` gains `StartSignIn`, `CompleteSignIn`, `ValidateSession`, `SignOut` (additive; `v1` stays compatible).
- **identity:** new `users` module (domain, use cases, Prisma `user`, `session`, `sign_in_attempt` tables, migration), `OAuthProvider` port with Google and fake adapters, env for the Google client and provider choice. Drops the `ping` table.
- **gateway:** auth routes, `SessionGuard`, `@CurrentActor`, session cache, `Origin` check, cookie handling; env `PUBLIC_ORIGIN`, cookie settings.
- **api-schemas:** `me`, auth error codes.
- **web:** session hook, sign-in screen, account menu, Account page, route guard; message IDs.
- **ui (`@meridian/ui`):** possibly an avatar and a menu component, with stories.
- **e2e:** sign-in fixture via the fake provider and authentication flows; compose `e2e` profile configures the fake provider.
- **docs:** ADR-008, ADR-014; `docs/env.md` and `.env.example` regenerated.
- **New dependencies:** `openid-client` in `identity` (in place of `passport-google-oauth20`), cookie parsing in `gateway`.
