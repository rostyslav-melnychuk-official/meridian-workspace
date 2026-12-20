# authentication Specification

## Purpose

Lets anyone with a Google account sign in to Meridian, keeps a record of them in Meridian's own database, keeps them signed in with a server-side session, and lets them sign out.

## Requirements

### Requirement: Sign in with Google
The system SHALL let a visitor sign in with a Google account whose email Google reports as verified. The visitor starts at `GET /api/auth/google` and, after Google's consent screen, returns through `GET /api/auth/google/callback`. No other sign-in method SHALL exist.

#### Scenario: Visitor signs in with Google
- **WHEN** a signed-out visitor chooses "Sign in with Google" and completes Google's consent screen
- **THEN** they are signed in and land back in the app

#### Scenario: Google account without a verified email is refused
- **WHEN** a visitor completes Google's consent screen with an account whose email is not verified
- **THEN** no account and no session are created, and the sign-in screen shows that the account cannot be used

#### Scenario: Visitor cancels Google's consent screen
- **WHEN** a visitor cancels or denies Google's consent screen
- **THEN** they return to the sign-in screen signed out, with a message that sign-in was cancelled

### Requirement: Open registration
The first successful sign-in with a Google account SHALL create a Meridian account for it, holding the Google account id, email, display name and avatar. No invitation or approval SHALL be required to create an account. A later sign-in with the same Google account SHALL use the same Meridian account, even if its email changed at Google, and SHALL refresh its display name, email and avatar from Google.

#### Scenario: First sign-in creates an account
- **WHEN** a Google account that has never signed in before signs in
- **THEN** a Meridian account is created with Google's display name, email and avatar

#### Scenario: Returning user keeps their account
- **WHEN** a user who signed in before signs in again after changing their name at Google
- **THEN** they get the same account (same id) with the new display name

### Requirement: Session cookie
A successful sign-in SHALL create a server-side session and set it in a cookie that scripts cannot read (`HttpOnly`), that is sent only on same-site navigations and requests (`SameSite=Lax`), and that is `Secure` outside local development. The browser SHALL hold no other credential (no tokens in storage or headers).

#### Scenario: Session cookie is set on sign-in
- **WHEN** a sign-in succeeds
- **THEN** the response sets one session cookie with `HttpOnly`, `SameSite=Lax` and `Path=/`, and no token appears in the response body or URL

#### Scenario: Requests without a valid session are rejected
- **WHEN** a request to an endpoint that needs a signed-in user carries no session cookie, an unknown one, or an expired one
- **THEN** the response is 401 problem+json with code `NOT_AUTHENTICATED`

### Requirement: Session lifetime
A session SHALL stay valid for 30 days after its last use, so a player who comes back for the next weekly game is still signed in. An expired session SHALL be refused.

#### Scenario: Session is extended by use
- **WHEN** a user makes a request with a session last used 20 days ago
- **THEN** the request succeeds and the session is valid for another 30 days

#### Scenario: Unused session expires
- **WHEN** a user makes a request with a session last used more than 30 days ago
- **THEN** the response is 401 with code `NOT_AUTHENTICATED` and the user must sign in again

### Requirement: Return to the requested page
A signed-out visitor who opens a page that needs sign-in SHALL be sent to the sign-in screen and, after signing in, returned to the page they asked for. Only paths inside the app SHALL be accepted as the return target; anything else SHALL fall back to the start page.

#### Scenario: Deep link survives sign-in
- **WHEN** a signed-out visitor opens `/account` and then signs in
- **THEN** they land on `/account` after signing in

#### Scenario: Foreign return target is ignored
- **WHEN** a sign-in is started with a return target of `https://evil.example/` or `//evil.example/`
- **THEN** after signing in the user lands on the app's start page

### Requirement: Sign-in cannot be forged across sites
A sign-in callback SHALL be accepted only in the same browser that started that sign-in, and only within 10 minutes of starting it. A callback that fails these checks SHALL create no session.

#### Scenario: Callback from another browser is refused
- **WHEN** the callback of a sign-in started in one browser is opened in a different browser
- **THEN** no session is created and the sign-in screen shows that sign-in failed

#### Scenario: Stale sign-in is refused
- **WHEN** the callback arrives more than 10 minutes after the sign-in was started
- **THEN** no session is created and the sign-in screen asks the visitor to try again

### Requirement: Current user
`GET /api/me` SHALL return the signed-in user's id, display name, email and avatar URL (when Google has one). The Account page SHALL show the same details and needs sign-in. Without a valid session it SHALL return 401, which the web app treats as "signed out", not as an error.

#### Scenario: Signed-in user reads their profile
- **WHEN** a signed-in user requests `GET /api/me`
- **THEN** the response is 200 with their id, display name, email and avatar URL

#### Scenario: Signed-in user opens the Account page
- **WHEN** a signed-in user opens `/account`
- **THEN** the page shows their display name, email and avatar

#### Scenario: Signed-out visitor sees the sign-in option
- **WHEN** a signed-out visitor opens the app
- **THEN** the page frame shows a "Sign in" action and no error message

### Requirement: Sign out
A signed-in user SHALL be able to sign out from the account menu. Signing out SHALL end the session on the server, clear the cookie, and forget any user data the web app holds. The ended session SHALL be refused afterwards, even if its cookie value is replayed.

#### Scenario: User signs out
- **WHEN** a signed-in user chooses "Sign out" in the account menu
- **THEN** they are on the start page signed out, and `GET /api/me` returns 401

#### Scenario: Ended session cannot be reused
- **WHEN** a request replays the cookie value of a session that was signed out
- **THEN** the response is 401 with code `NOT_AUTHENTICATED`

### Requirement: State-changing requests come from the app
Every `POST`, `PUT`, `PATCH` and `DELETE` request under `/api` SHALL be refused unless its `Origin` header is the app's own public origin.

#### Scenario: Request from another origin is refused
- **WHEN** a `POST /api/auth/logout` arrives with `Origin: https://evil.example`
- **THEN** the response is 403 problem+json with code `ORIGIN_NOT_ALLOWED` and the session stays valid

### Requirement: Test sign-in outside production
Outside production, the system SHALL support a fake Google provider that signs in a named test user without contacting Google, so development and system tests need no Google credentials. Production SHALL refuse to start with the fake provider configured.

#### Scenario: Test user signs in through the fake provider
- **WHEN** the fake provider is configured and a sign-in is started for test user `player1`
- **THEN** a session for `player1` is created without any request to Google

#### Scenario: Production refuses the fake provider
- **WHEN** `identity` starts with `NODE_ENV=production` and the fake provider configured
- **THEN** it exits at startup with an error naming the setting
