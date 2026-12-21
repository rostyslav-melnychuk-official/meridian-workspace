## MODIFIED Requirements

### Requirement: Permission catalogue
Every permission SHALL be declared once in the shared catalogue `@meridian/permissions`, with its name, a one-line description, the domain that enforces it, and whether it can be granted in the app. Names SHALL have the form `<domain>.<resource>.<action>` (lowercase; words within a segment joined by `-`), and a permission SHALL grant its action on every resource of that type. No wildcards SHALL exist in names, grants or checks. The catalogue SHALL contain exactly these permissions:

| Permission | Enforced by | Grantable in the app | Allows |
|---|---|---|---|
| `identity.permission.manage` | `identity` | no (only `ADMIN_EMAIL`) | List users and grant or revoke their permissions |
| `game.campaign.create` | `game` | yes | Create campaigns, becoming their GM |
| `activity.history.read` | `activity` | yes | Read the change history of any sheet |

A change that adds a permission SHALL add it to this table. A change that removes a permission SHALL remove its stored grants in the same deploy. Character sheets need no permission: who sees and edits a sheet follows from campaign membership and assignment (character-sheets spec).

#### Scenario: Catalogue names are well formed
- **WHEN** the catalogue is loaded
- **THEN** every name matches `<domain>.<resource>.<action>`, every name is unique, and every entry has a description, an enforcing domain and a grantable flag

#### Scenario: Unknown permission cannot be granted
- **WHEN** a user holding `identity.permission.manage` grants `game.campaign.fly`, which is not in the catalogue
- **THEN** the request is refused with 400 `UNKNOWN_PERMISSION` and nothing is stored

#### Scenario: Admin gets the campaign permission
- **WHEN** `identity` starts after the deploy that adds `game.campaign.create`
- **THEN** the `ADMIN_EMAIL` user holds `game.campaign.create`, and no other user gains it until the admin grants it

#### Scenario: Retired sheet permissions are removed
- **WHEN** the deploy that removes `character.sheet.create`, `character.sheet.assign`, `character.sheet.update` and `character.sheet.delete` runs, and users held them
- **THEN** no user holds any of them, no stored grant of them remains, the Users screen and the Account page don't show them, and every other grant is unchanged

### Requirement: Permissions are granted and revoked in the app
A user holding `identity.permission.manage` SHALL be able to list users, and grant or revoke any grantable catalogue permission for any user, including themselves. Granting a permission the user already has, or revoking one they don't have, SHALL succeed without change. Each grant SHALL record who granted it and when. Grants SHALL be direct, from a permission to a user. A permission that is not grantable SHALL be refused for both grant and revoke with 400 `PERMISSION_NOT_GRANTABLE`. `identity` SHALL check `identity.permission.manage` against its own stored grants, not against what the caller claims.

#### Scenario: Admin grants a permission
- **WHEN** the admin grants `game.campaign.create` to a user
- **THEN** the user's entry in the users list shows `game.campaign.create`, and the grant records the admin and the time

#### Scenario: Admin revokes a permission
- **WHEN** the admin revokes `game.campaign.create` from a user who holds it
- **THEN** the user's entry no longer shows it

#### Scenario: Granting twice changes nothing
- **WHEN** the admin grants a permission the user already holds
- **THEN** the request succeeds and the user still holds it once, with the original grant's granter and time

#### Scenario: Grant to an unknown user is refused
- **WHEN** the admin grants a permission to a user id that doesn't exist
- **THEN** the request is refused with 404 `USER_NOT_FOUND`

#### Scenario: Permission management cannot be granted
- **WHEN** the admin grants `identity.permission.manage` to another user
- **THEN** the request is refused with 400 `PERMISSION_NOT_GRANTABLE` and nothing is stored

#### Scenario: User without the manage permission cannot grant
- **WHEN** a signed-in user without `identity.permission.manage` tries to grant themselves a permission
- **THEN** the request is refused with 403 `PERMISSION_REQUIRED` naming `identity.permission.manage`, and nothing is stored

#### Scenario: User without the manage permission cannot list users
- **WHEN** a signed-in user without `identity.permission.manage` requests the users list
- **THEN** the request is refused with 403 `PERMISSION_REQUIRED`

### Requirement: Changes reach the user's requests quickly
A grant or a revoke SHALL apply to the user's requests within about 30 s, without the user signing in again.

#### Scenario: Granted permission arrives without signing in again
- **WHEN** the admin grants `game.campaign.create` to a signed-in user
- **THEN** within 30 s that user's `GET /api/me` includes `game.campaign.create`, in the same session

#### Scenario: Revoked permission stops working without signing in again
- **WHEN** the admin revokes a permission from a signed-in user
- **THEN** within 30 s that user's requests no longer carry it

### Requirement: Current user's permissions
`GET /api/me` SHALL return, in addition to the profile, the user's `permissions` (names) and nothing else about access: no admin flag or role. The Account page SHALL show the user's permissions by their descriptions. The web app SHALL use them only to hide actions and gate screens; it SHALL decide nothing.

#### Scenario: User sees their permissions on the Account page
- **WHEN** a user holding `game.campaign.create` opens `/account`
- **THEN** the page lists "Create campaigns, becoming their GM" among what they can do

#### Scenario: User without permissions sees none
- **WHEN** a user without permissions opens `/account`
- **THEN** the page says they have no special permissions

### Requirement: The owning service enforces permissions
Every permission check SHALL be made by the service named by the permission's domain, in its use case, against the caller's permissions. A check SHALL name exactly one permission and SHALL never check a role or an email. A missing permission SHALL be refused with 403 `PERMISSION_REQUIRED`, naming the permission in the problem's `detail`. The gateway MAY refuse earlier with the same answer, but only as a shortcut in addition to the service's check.

#### Scenario: Request without the permission is refused
- **WHEN** a signed-in user without `game.campaign.create` calls an operation that requires it
- **THEN** the response is 403 `PERMISSION_REQUIRED` and its `detail` names `game.campaign.create`

#### Scenario: Caller's permissions reach the service
- **WHEN** a signed-in user holding `game.campaign.create` calls a service through the gateway
- **THEN** the service sees an actor with the user's id that can `game.campaign.create` and cannot `activity.history.read`
