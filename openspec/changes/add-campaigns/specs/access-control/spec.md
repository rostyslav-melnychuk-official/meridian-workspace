# Spec Delta

## MODIFIED Requirements

### Requirement: Permission catalogue
Every permission SHALL be declared once in the shared catalogue `@meridian/permissions`, with its name, a one-line description, the domain that enforces it, and whether it can be granted in the app. Names SHALL have the form `<domain>.<resource>.<action>` (lowercase; words within a segment joined by `-`), and a permission SHALL grant its action on every resource of that type. No wildcards SHALL exist in names, grants or checks. The catalogue SHALL contain exactly these permissions:

| Permission | Enforced by | Grantable in the app | Allows |
|---|---|---|---|
| `identity.permission.manage` | `identity` | no (only `ADMIN_EMAIL`) | List users and grant or revoke their permissions |
| `campaign.campaign.create` | `campaign` | yes | Create campaigns, becoming their GM |
| `character.sheet.create` | `character` | yes | Create character sheets |
| `character.sheet.assign` | `character` | yes | Assign sheets to players and unassign them |
| `character.sheet.update` | `character` | yes | Edit any sheet, assigned or not |
| `character.sheet.delete` | `character` | yes | Delete sheets |
| `activity.history.read` | `activity` | yes | Read the change history of any sheet |

A change that adds a permission SHALL add it to this table.

#### Scenario: Catalogue names are well formed
- **WHEN** the catalogue is loaded
- **THEN** every name matches `<domain>.<resource>.<action>`, every name is unique, and every entry has a description, an enforcing domain and a grantable flag

#### Scenario: Unknown permission cannot be granted
- **WHEN** a user holding `identity.permission.manage` grants `character.sheet.fly`, which is not in the catalogue
- **THEN** the request is refused with 400 `UNKNOWN_PERMISSION` and nothing is stored

#### Scenario: Admin gets the campaign permission
- **WHEN** `identity` starts after the deploy that adds `campaign.campaign.create`
- **THEN** the `ADMIN_EMAIL` user holds `campaign.campaign.create`, and no other user gains it until the admin grants it
