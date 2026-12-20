# Spec Delta

## Purpose

Decides what a signed-in user may do in Meridian: which permissions exist, who the admins are, how admins grant and revoke permissions, how every request carries the caller's effective permissions, and how the service that owns the data enforces them (ADR-019).

## ADDED Requirements

### Requirement: Permission catalogue
Every permission SHALL be declared once in the shared catalogue `@meridian/permissions`, with its name, a one-line description, and the domain that enforces it. Names SHALL have the form `<domain>.<resource>.<action>` (lowercase; words within a segment joined by `-`), and a permission SHALL grant its action on every resource of that type. No wildcards SHALL exist in names, grants or checks. The catalogue SHALL contain exactly these permissions:

| Permission | Enforced by | Allows |
|---|---|---|
| `character.sheet.create` | `character` | Create character sheets |
| `character.sheet.assign` | `character` | Assign sheets to players and unassign them |
| `character.sheet.update` | `character` | Edit any sheet, assigned or not |
| `character.sheet.delete` | `character` | Delete sheets |
| `activity.history.read` | `activity` | Read the change history of any sheet |

A change that adds a permission SHALL add it to this table.

#### Scenario: Catalogue names are well formed
- **WHEN** the catalogue is loaded
- **THEN** every name matches `<domain>.<resource>.<action>`, every name is unique, and every entry has a description and an enforcing domain

#### Scenario: Unknown permission cannot be granted
- **WHEN** an admin grants `character.sheet.fly`, which is not in the catalogue
- **THEN** the request is refused with 400 `UNKNOWN_PERMISSION` and nothing is stored

### Requirement: No permissions by default
A user SHALL hold no permission unless an admin granted it to them or they are an admin. Signing in for the first time SHALL grant nothing.

#### Scenario: New user holds no permissions
- **WHEN** a Google account that is not listed in `ADMIN_EMAILS` signs in for the first time
- **THEN** `GET /api/me` returns an empty `permissions` list and `isAdmin: false`

### Requirement: Admins from configuration
A user SHALL be an admin exactly when their email, as Google last verified it at sign-in, is listed in `identity`'s `ADMIN_EMAILS` setting (comma-separated, compared case-insensitively). An admin SHALL hold every permission in the catalogue, whatever their grants. The app SHALL offer no way to make or unmake an admin. Admin status SHALL be decided again each time a session is validated, so a change to `ADMIN_EMAILS` takes effect after a restart of `identity` without signing in again.

#### Scenario: Listed email signs in as admin
- **WHEN** a user whose email is listed in `ADMIN_EMAILS` (in any letter case) signs in
- **THEN** `GET /api/me` returns `isAdmin: true` and every permission in the catalogue

#### Scenario: Removed admin loses admin powers
- **WHEN** an admin's email is removed from `ADMIN_EMAILS` and `identity` restarts
- **THEN** within about 30 s their requests carry only the permissions granted to them, and `GET /api/me` returns `isAdmin: false`

### Requirement: Admins grant and revoke permissions
An admin SHALL be able to grant any catalogue permission to any user and revoke it. Granting a permission the user already has, or revoking one they don't have, SHALL succeed without change. Each grant SHALL record who granted it and when. Grants SHALL be direct, from a permission to a user. Grants held by an admin SHALL be kept but SHALL NOT change their effective permissions while they are an admin.

#### Scenario: Admin grants a permission
- **WHEN** an admin grants `character.sheet.create` to a user
- **THEN** the user's entry in the users list shows `character.sheet.create`, and the grant records the admin and the time

#### Scenario: Admin revokes a permission
- **WHEN** an admin revokes `character.sheet.create` from a user who holds it
- **THEN** the user's entry no longer shows it

#### Scenario: Granting twice changes nothing
- **WHEN** an admin grants a permission the user already holds
- **THEN** the request succeeds and the user still holds it once, with the original grant's admin and time

#### Scenario: Grant to an unknown user is refused
- **WHEN** an admin grants a permission to a user id that doesn't exist
- **THEN** the request is refused with 404 `USER_NOT_FOUND`

### Requirement: Only admins manage users and grants
Listing users, granting and revoking SHALL be allowed to admins only. This SHALL NOT be a permission, so no grant can give it. `identity` SHALL decide admin status from its own data when it handles these requests, not from what the caller claims.

#### Scenario: Non-admin cannot grant
- **WHEN** a signed-in user who is not an admin tries to grant themselves a permission
- **THEN** the request is refused with 403 `ADMIN_REQUIRED` and nothing is stored

#### Scenario: Non-admin cannot list users
- **WHEN** a signed-in user who is not an admin requests the users list, even while holding every catalogue permission by grants
- **THEN** the request is refused with 403 `ADMIN_REQUIRED`

### Requirement: Changes reach the user's requests quickly
A grant, a revoke, or a change of admin status SHALL apply to the user's requests within about 30 s, without the user signing in again.

#### Scenario: Granted permission arrives without signing in again
- **WHEN** an admin grants `character.sheet.create` to a signed-in user
- **THEN** within 30 s that user's `GET /api/me` includes `character.sheet.create`, in the same session

#### Scenario: Revoked permission stops working without signing in again
- **WHEN** an admin revokes a permission from a signed-in user
- **THEN** within 30 s that user's requests no longer carry it

### Requirement: Current user's permissions
`GET /api/me` SHALL return, in addition to the profile, the user's effective `permissions` (names) and `isAdmin`. The Account page SHALL show the user's permissions by their descriptions, or that they are an admin and can do everything. The web app SHALL use these only to hide actions and gate screens; it SHALL decide nothing.

#### Scenario: User sees their permissions on the Account page
- **WHEN** a user holding `character.sheet.create` opens `/account`
- **THEN** the page lists "Create character sheets" among what they can do

#### Scenario: User without permissions sees none
- **WHEN** a user without permissions opens `/account`
- **THEN** the page says they have no special permissions

### Requirement: The owning service enforces permissions
Every permission check SHALL be made by the service named by the permission's domain, in its use case, against the caller's effective permissions as the gateway forwarded them. A check SHALL name exactly one permission and SHALL never check a role or admin status. A missing permission SHALL be refused with 403 `PERMISSION_REQUIRED`, naming the permission in the problem's `detail`. The gateway MAY refuse earlier with the same answer, but only as a shortcut in addition to the service's check.

#### Scenario: Request without the permission is refused
- **WHEN** a signed-in user without `character.sheet.create` calls an operation that requires it
- **THEN** the response is 403 `PERMISSION_REQUIRED` and its `detail` names `character.sheet.create`

#### Scenario: Caller's permissions reach the service
- **WHEN** a signed-in user holding `character.sheet.create` calls a service through the gateway
- **THEN** the service sees an actor with the user's id that can `character.sheet.create` and cannot `character.sheet.delete`

### Requirement: Users screen for admins
The web app SHALL have a Users screen at `/admin/users`, for admins only, listing every user (avatar, display name, email, admin or not) with a control per catalogue permission to grant or revoke it. Admins SHALL be shown as holding every permission, with their controls disabled. The account menu SHALL show a link to it to admins only. A signed-in non-admin opening it SHALL see a "not allowed" screen; a signed-out visitor SHALL be sent to sign in. The screen SHALL work on a phone at 360 px wide.

#### Scenario: Admin grants a permission on the Users screen
- **WHEN** an admin opens `/admin/users` and ticks "Create character sheets" for a player
- **THEN** the box stays ticked after a reload, and the player's Account page lists that permission

#### Scenario: Non-admin cannot open the Users screen
- **WHEN** a signed-in user who is not an admin opens `/admin/users`
- **THEN** they see the "not allowed" screen and no user data, and their account menu has no Users link

#### Scenario: Admin's own permissions cannot be changed
- **WHEN** an admin views an admin's row on the Users screen
- **THEN** the row is marked as admin and its permission controls are disabled
