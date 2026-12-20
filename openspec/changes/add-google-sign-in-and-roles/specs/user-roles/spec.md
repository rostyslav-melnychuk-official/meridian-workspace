# Spec Delta

## Purpose

Defines the site-wide roles every Meridian account has (`player`, `gm`, `admin`), who decides them, and what each role is allowed to do across the whole site, independent of any one campaign.

## ADDED Requirements

### Requirement: Every account has exactly one site-wide role
Every account SHALL have exactly one site-wide role: `player`, `gm` or `admin`. `player` is the default. `gm` adds the right to run campaigns (used by the campaigns capability). `admin` includes every right of `gm` and adds managing other users' roles. The role SHALL be returned with the current user.

#### Scenario: New account is a player
- **WHEN** a Google account that is not listed as an admin signs in for the first time
- **THEN** the new account's role is `player`

### Requirement: Admins are designated by configuration
An account whose email is in the configured admin list (`ADMIN_EMAILS`, compared case-insensitively) SHALL have the role `admin` from its next sign-in. An account that was `admin` but whose email is no longer listed SHALL become `player` at its next sign-in. The admin role SHALL NOT be granted or removed in the app.

#### Scenario: Listed email signs in as admin
- **WHEN** a Google account whose email is listed in `ADMIN_EMAILS` (in any letter case) signs in
- **THEN** the account's role is `admin`

#### Scenario: Removed admin loses the role
- **WHEN** an admin's email is removed from `ADMIN_EMAILS` and they sign in again
- **THEN** their role is `player`

### Requirement: Admin lists users
An admin SHALL be able to see every account with its display name, email, avatar, role and when it last signed in, sorted by display name. Nobody else SHALL be able to list users.

#### Scenario: Admin opens the Users screen
- **WHEN** an admin opens the Users screen
- **THEN** every account is listed with display name, email, role and last sign-in time

#### Scenario: Non-admin cannot list users
- **WHEN** a `gm` or `player` requests `GET /api/users`
- **THEN** the response is 403 problem+json with code `ADMIN_ROLE_REQUIRED`

#### Scenario: Non-admin does not see the Users screen
- **WHEN** a `gm` or `player` opens `/admin/users`
- **THEN** they see a "not allowed" page, and the account menu has no link to the Users screen

### Requirement: Admin promotes and demotes GMs
An admin SHALL be able to set another account's role to `gm` or back to `player`. The change SHALL apply to that user's requests within one minute, without them signing in again. Only an admin SHALL be able to change roles.

#### Scenario: Admin promotes a player to GM
- **WHEN** an admin sets a `player`'s role to `gm` on the Users screen
- **THEN** the Users screen shows the account as `gm`, and within one minute that user's `GET /api/me` returns role `gm`

#### Scenario: Admin demotes a GM to player
- **WHEN** an admin sets a `gm`'s role to `player`
- **THEN** that user's `GET /api/me` returns role `player` within one minute

#### Scenario: Non-admin cannot change roles
- **WHEN** a `gm` sends `PUT /api/users/<id>/role` with role `gm`
- **THEN** the response is 403 with code `ADMIN_ROLE_REQUIRED` and the role is unchanged

### Requirement: The admin role is managed only by configuration
Setting a role SHALL accept only `gm` or `player`. Changing the role of an `admin` account, including one's own, SHALL be refused, so an admin can never lock themselves or another admin out in the app.

#### Scenario: Admin cannot change another admin's role
- **WHEN** an admin sets the role of an `admin` account to `player`
- **THEN** the response is 409 problem+json with code `ADMIN_ROLE_MANAGED_BY_CONFIG` and the role is unchanged

#### Scenario: Role admin cannot be granted in the app
- **WHEN** an admin sends `PUT /api/users/<id>/role` with role `admin`
- **THEN** the response is 400 with code `VALIDATION_FAILED` and the role is unchanged

#### Scenario: Unknown user
- **WHEN** an admin sets the role of an account id that does not exist
- **THEN** the response is 404 problem+json with code `USER_NOT_FOUND`
