# Proposal

## Why

Campaigns are in place (`add-campaigns`): a GM creates one and players join through an invite link. The reason Meridian exists in phase 1 is still missing: the character sheet. Players keep their hero on the paper sheet ("Реєстр героя"), and the GM can't see the table's sheets in one place. This change adds digital character sheets inside a campaign, lets the GM hand them to players, and puts them on the campaign screen, so a player opens their hero on the phone at the table.

Campaigns were built first so that every sheet belongs to a campaign from creation, and every sheet rule can be a campaign relationship (ADR-020). That also lets this change retire the global `character.sheet.*` permissions, which were designed before campaigns existed.

## What Changes

Phase 1 (character management). Services: `game` (new `characters` module), `identity`, `gateway`, `web`, `packages/permissions`, `packages/api-schemas`, `packages/ui`, `apps/e2e`.

- **The sheet model** (resolves ADR open question 1): hero name, real name, four stats (Brawler, Stuntman, Tactician, Symbol, each from −6 to +6), a power reserve from 0 (fresh) to 5 (out of the fight), origin, abilities and limitations as plain text, and signature moves and allies and enemies as lists of plain text. Field names are English; what players write is kept as written, in any language.
- **Sheets belong to one campaign.** The campaign's GM creates sheets (unassigned to start with) and assigns them to the campaign's players. A player can create their own sheet in a campaign they play in, and it is assigned to them.
- **Who sees and edits what** (relationships only, no permissions):
  - The GM sees and edits every sheet in their campaign, assigns and unassigns, archives and restores, and deletes.
  - A player sees and edits only the sheets assigned to them, while they are a member of the campaign. They can't see other players' sheets or the GM's unassigned ones.
  - Anyone else, the admin included, gets "not found".
- **Status: active or archived.** A player has at most one active sheet per campaign. Archived sheets are kept and read-only, for retired or fallen heroes, and the GM can restore one.
- **Removed players keep their assignment but lose access.** A player removed from a campaign, or who leaves it, can no longer see the campaign's sheets. The GM sees the sheet as assigned to a former member and can reassign it. If the player rejoins, they get it back.
- **Concurrent edits are caught.** Saving a sheet someone else changed in the meantime is refused with a conflict instead of silently overwriting. The power reserve has its own quick control for use during play, with no conflict check.
- **BREAKING (permissions):** the four `character.sheet.*` permissions (`create`, `assign`, `update`, `delete`) are removed from the catalogue, and an `identity` migration deletes their stored grants. No `game.sheet.*` permissions replace them: the GM relationship covers what they granted, inside the GM's own campaign. `activity.history.read` stays until the history change decides its fate.
- **Web.** A "Characters" panel on the campaign screen (the GM: every sheet with its player and status, "New character", assign, archive, restore, delete; a player: their own sheet, or "Create my character"). A sheet screen in the paper sheet's style, with an edit form and a quick power-reserve control. Both work on a 360 px phone.
- **Docs.** ADR-020 and ADR-019 are updated (sheet rules are relationships; `character.sheet.*` retired), open question 1 is resolved, and the skills that use `character.sheet.*` and the `character` service in examples are corrected.

### Out of scope

- **Portraits** (ADR-018: `PortraitStorage`, `ImageProcessor`, `/api/sheets/:id/portrait`). They come next, in `add-sheet-portraits`.
- **Change history and live updates.** No Kafka in this change: no `game.sheet.v1` events, no outbox relay in `game`, no `activity` service, no SSE. They come in the change after portraits, which also decides `activity.history.read`.
- **Players seeing each other's sheets** (a party view). Each player sees only their own.
- **A list of a user's characters across campaigns**, and NPC sheets as a separate kind: an unassigned sheet is just a GM's sheet.
- **Moving a sheet to another campaign**, copying sheets, and more than one GM per sheet.
- **Linking a sheet to its PC note in the vault** (open question 2, phase 2). The link column is added when phase 2 needs it.
- **Dice rolls and other play features** that use the stats.

## Capabilities

### New Capabilities
- `character-sheets`: the sheet model, sheets in a campaign, creating, assigning, editing, archiving, restoring and deleting them, who sees and edits which sheet, conflict handling, and the characters panel and sheet screen.

### Modified Capabilities
- `access-control`: the permission catalogue drops `character.sheet.create`, `character.sheet.assign`, `character.sheet.update` and `character.sheet.delete`, and stored grants of them are removed. Examples in other requirements that name them now use `game.campaign.create`.

## Impact

- **packages/permissions:** remove the four `character.sheet.*` entries.
- **identity:** a Prisma migration that deletes `user_permission` rows named `character.sheet.*`; tests that use those names switch to catalogue permissions that remain.
- **proto:** `meridian.game.v1` gains `CharacterService` (8 RPCs). Additive, so `buf breaking` passes.
- **game:** a `characters` module (domain `Sheet`, `SheetContent`, `SheetPolicy`; use cases; a `SheetRepository` port with in-memory and Prisma adapters; gRPC controller), a `sheet` table and its migration; the `campaigns` module gains a facade (`CampaignsFacade`) that `characters` uses to read membership.
- **api-schemas:** sheet request and response schemas (`sheets.ts`); error codes `SHEET_NOT_FOUND`, `ACTIVE_SHEET_EXISTS`, `NOT_A_PLAYER`, `SHEET_ARCHIVED`, `SHEET_VERSION_CONFLICT`.
- **gateway:** a `sheets` module (8 routes), a `CharacterClient` gRPC adapter for `game`, assignee names from `identity.GetUserProfiles`.
- **ui:** new kit components `StatTile`, `Stepper` and `PowerReserveTrack`, with stories and visual baselines.
- **web:** `features/sheets` (sheet screen, edit form, power-reserve control), a characters panel on the campaign screen, form components for a number stepper and a text list, message IDs, MSW handlers.
- **e2e:** the `gm` fixture no longer gets `character.sheet.*`; access-control tests use remaining permissions; new `tests/character-sheets/`.
- **docs and skills:** ADR-019, ADR-020, open question 1; `backend-architecture`, `backend-gateway-endpoint`, `backend-grpc-endpoint`, `backend-persistence`, `backend-infra-adapter`, `backend-events`, `e2e-testing` and `frontend-architecture` examples.
- **New dependencies:** none.
