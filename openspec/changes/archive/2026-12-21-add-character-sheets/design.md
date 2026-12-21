# Design

## Context

See proposal.md for why. What exists today, after `add-campaigns`:

- `game` has one module, `campaigns` (`campaign`, `campaign_member`, `CampaignPolicy`, `CampaignRepository` with `membershipOf` and `members`). It has no facade yet, because nothing else in `game` needed one. No Kafka code exists in the repo (no `packages/messaging`).
- The gateway composes names: it calls `game`, then `identity.GetUserProfiles` for the user ids, and shows a missing profile as "Unknown user". It maps gRPC codes to HTTP in one place (`ALREADY_EXISTS` and `ABORTED` → 409, `FAILED_PRECONDITION` → 422) and passes `meridian-error-code` through as the problem `code`.
- `identity`'s persistence mapper drops stored grants whose name isn't in the catalogue, so a name removed from the catalogue already stops working. Only the rows stay behind.
- The web app has `features/campaigns` (with a campaign screen and a feature-local `ConfirmDialog`), form components `TextField`, `TextareaField` and `CheckboxField`, and the kit components `Panel`, `LabelTag`, `NumberMarker`, `Dialog`, `DropdownMenu`, `Badge`, `Button`, `Input`, `Textarea` and `Toast`.

## Goals / Non-Goals

**Goals:**
- A `characters` module in `game` built like `campaigns` (domain policy, ports with contract suites, Testcontainers, an in-process gRPC e2e test). It reads membership only through a new `campaigns` facade.
- A data model ready for the next two changes. Portraits add a `portrait_key` column (ADR-018). History adds outbox events keyed by sheet id that carry the sheet's `version` as `aggregate_version` (ADR-005).

**Non-Goals:**
- Events, outbox or the relay. The `version` column is kept for conflict checks now and reused by events later, but nothing is published.
- A local copy of user names in `game`. Assignee names are composed in the gateway, as member names are.

## Decisions

### 1. Everything lives in `game`, in a new `characters` module

- **Data it owns:** `sheet`, in the `game` database. No other service stores sheets.
- **Module boundary:** `characters` imports only `campaigns/campaigns.facade.ts` (`backend-architecture` rule 5). `campaigns` never imports `characters`.
- **Why:** ADR-020 already placed sheets here. Membership and sheets share one database, so a removed player loses access on their next request, with no copy to keep in sync.

### 2. `CampaignsFacade`: the only way `characters` learns about membership

```ts
abstract class CampaignsFacade {
  /** null when the user is not a member, or the campaign doesn't exist. */
  membershipOf(campaignId: string, userId: string): Promise<'gm' | 'player' | null>;
  /** user ids of the current players, for "is this assignee a player?" and "former member". */
  playerIds(campaignId: string): Promise<ReadonlySet<string>>;
}
```

Implemented in `campaigns` over `CampaignRepository` and exported by `CampaignsModule`. A fake (`InMemoryCampaignsFacade`) serves the `characters` unit tests.

- **Alternative considered:** reading `campaign_member` directly from the sheet repository with a join. It would be faster, but it couples the two modules' tables and breaks the rule that keeps a module splittable.

### 3. Access is a domain policy over (membership, assignee, status)

`SheetPolicy` (pure, unit-tested as a table) decides every action from the actor's membership, the sheet's assignee and its status:

| Action | GM | Assigned player | Other player / non-member |
|---|---|---|---|
| see (get, list) | any sheet | own sheets, active or archived | 404 `SHEET_NOT_FOUND` |
| edit content, set power reserve | active sheets (422 `SHEET_ARCHIVED` otherwise) | own active sheet (422 `SHEET_ARCHIVED` otherwise) | 404 `SHEET_NOT_FOUND` |
| assign / unassign, archive / restore, delete | yes | 403 `CAMPAIGN_GM_REQUIRED` | 404 `SHEET_NOT_FOUND` |
| create | unassigned sheet | sheet assigned to themselves | 404 `CAMPAIGN_NOT_FOUND` |

- Use cases load the sheet by id, then `membershipOf(sheet.campaignId, actor.userId)`, then ask the policy. "Not found" is decided before "GM required", so a non-member learns nothing (same order as ADR-020).
- **No permissions at all.** `actor.can(...)` is never called in `characters`. The admin gets no special access (spec "Admin cannot see other people's sheets").
- A player's membership is checked on every request; the assignment alone never grants access. This is what makes "Removed players lose their sheets until they return" hold with no clean-up step.

### 4. One active sheet per player per campaign, held by the database

A partial unique index enforces it, so two concurrent creates or assigns can't both win:

```sql
CREATE UNIQUE INDEX sheet_one_active_per_player
  ON sheet (campaign_id, assignee_id) WHERE status = 'active' AND assignee_id IS NOT NULL;
```

The repository maps this index's unique violation to `ActiveSheetExistsError` (`ALREADY_EXISTS`, `ACTIVE_SHEET_EXISTS`). The use cases also check first, so the usual case gets a clean error without relying on the exception.

### 5. Former members keep their assignment

Removing a player doesn't touch `sheet`. That avoids a `campaigns` → `characters` call, which would make the modules depend on each other both ways. `ListSheets` and `GetSheet` return `assignee_is_member`, computed from `playerIds`, so the GM sees "Former member". The index from §4 still counts a former member's active sheet, which is what lets them get it back when they rejoin.

- **Alternative considered:** unassigning on removal. It needs the reverse dependency (or an in-process event), and a returning player would lose their hero.

### 6. Optimistic concurrency with a `version` column

- `sheet.version` starts at 1. Every change (content, power reserve, assign, status) increments it in the same `UPDATE`.
- `UpdateSheet` carries `expected_version`. The repository runs `UPDATE … WHERE id = $1 AND version = $2`. If no row matches but the sheet exists, the result is `SheetVersionConflictError` (`ABORTED`, `SHEET_VERSION_CONFLICT`, HTTP 409).
- `SetPowerReserve`, `AssignSheet` and `SetSheetStatus` take no version: each changes a single fact, and last write wins. The power reserve is tapped during play, and failing those taps would only annoy people.
- **Why `version` rather than `updated_at`:** it is exact, it shows up in responses for the web app to send back, and it becomes the event's `aggregate_version` later.

### 7. Data model (`game` database, `backend-persistence` conventions)

```
sheet  id uuid (v7) PK · campaign_id uuid FK → campaign ON DELETE CASCADE
       · assignee_id uuid NULL                       -- identity user id, no FK across databases
       · status text CHECK IN ('active','archived') · version int NOT NULL DEFAULT 1
       · hero_name text · real_name text NOT NULL DEFAULT ''
       · brawler, stuntman, tactician, symbol smallint CHECK BETWEEN -6 AND 6
       · power_reserve smallint CHECK BETWEEN 0 AND 5
       · origin, abilities, limitations text NOT NULL DEFAULT ''
       · signature_moves text[] NOT NULL DEFAULT '{}' · allies_and_enemies text[] NOT NULL DEFAULT '{}'
       · created_by uuid · created_at timestamptz · updated_at timestamptz
       INDEX (campaign_id) · partial UNIQUE from §4 (raw SQL in the migration)
```

- The FK to `campaign` is inside one database and one service, so it is allowed. Campaigns can't be deleted yet; the cascade only keeps the schema honest for when they can.
- Lists are `text[]`. They have no identity of their own, are always read and written whole, and stay small (20 items at most).
- Check constraints repeat the domain limits as a last guard. Lengths are checked in the domain only, because Postgres counts characters differently from the code-point rule.
- **Domain value objects:** `HeroName`, `RealName`, `Stat` (−6..6), `PowerReserve` (0..5), `SheetText` (≤ 2000 code points), `SheetList` (≤ 20 items, trimmed, blanks dropped, each ≤ 300 code points). `SheetContent` groups them. The Zod schema in `api-schemas/src/sheets.ts` applies the same rules with message IDs, so the form and the service agree.

### 8. gRPC: `CharacterService` in `meridian.game.v1`

`proto/meridian/game/v1/character_service.proto`. Every RPC requires `x-user-id`. `Sheet` carries `id`, `campaign_id`, `status`, `version`, `assignee_user_id` (optional), `assignee_is_member`, the content fields, `created_at`, `updated_at`, and `my_access` (`EDIT` / `MANAGE` / `READ`) so the web app knows which controls to show without repeating the policy.

| RPC | Who may | Errors (`meridian-error-code`) |
|---|---|---|
| `CreateSheet(campaign_id, content)` → `Sheet` | GM (unassigned), player (assigned to themselves) | `CAMPAIGN_NOT_FOUND`, `ACTIVE_SHEET_EXISTS`, `VALIDATION_FAILED` |
| `ListSheets(campaign_id)` → `SheetSummary[]` (id, hero name, status, power reserve, assignee, `assignee_is_member`, by hero name) | member; filtered by §3 | `CAMPAIGN_NOT_FOUND` |
| `GetSheet(sheet_id)` → `Sheet` | §3 "see" | `SHEET_NOT_FOUND` |
| `UpdateSheet(sheet_id, expected_version, content)` → `Sheet` | §3 "edit" | `SHEET_NOT_FOUND`, `SHEET_ARCHIVED`, `SHEET_VERSION_CONFLICT`, `VALIDATION_FAILED` |
| `SetPowerReserve(sheet_id, level)` → `Sheet` | §3 "edit" | `SHEET_NOT_FOUND`, `SHEET_ARCHIVED`, `VALIDATION_FAILED` |
| `AssignSheet(sheet_id, optional assignee_user_id)` → `Sheet` | GM | `SHEET_NOT_FOUND`, `CAMPAIGN_GM_REQUIRED`, `NOT_A_PLAYER` (`FAILED_PRECONDITION`), `ACTIVE_SHEET_EXISTS` |
| `SetSheetStatus(sheet_id, status)` → `Sheet` | GM | `SHEET_NOT_FOUND`, `CAMPAIGN_GM_REQUIRED`, `ACTIVE_SHEET_EXISTS` (restore) |
| `DeleteSheet(sheet_id)` | GM | `SHEET_NOT_FOUND`, `CAMPAIGN_GM_REQUIRED` |

Additive within `meridian.game.v1` (a new service and messages), so `buf breaking` passes and nothing published breaks. Setting the status to the value it already has, or assigning to the current assignee, succeeds without change and without a new version.

### 9. REST (gateway `sheets` module; Zod in `api-schemas/src/sheets.ts`)

| Route | gRPC | Notes |
|---|---|---|
| `GET /api/campaigns/{campaignId}/sheets` | `ListSheets` + `GetUserProfiles` | `{ sheets: SheetSummary[] }` with `assignee: { userId, displayName, avatarUrl?, isMember } \| null` |
| `POST /api/campaigns/{campaignId}/sheets` | `CreateSheet` | 201; body `SheetContentInput` (only `heroName` required) |
| `GET /api/sheets/{sheetId}` | `GetSheet` + `GetUserProfiles` | `SheetDetail` with `version`, `myAccess`, `assignee` |
| `PUT /api/sheets/{sheetId}` | `UpdateSheet` | body `{ version, content }`; the whole content, not a patch |
| `PUT /api/sheets/{sheetId}/power-reserve` | `SetPowerReserve` | `{ level }` |
| `PUT /api/sheets/{sheetId}/assignee` | `AssignSheet` | `{ userId: string \| null }` |
| `PUT /api/sheets/{sheetId}/status` | `SetSheetStatus` | `{ status: 'active' \| 'archived' }` |
| `DELETE /api/sheets/{sheetId}` | `DeleteSheet` | 204 |

- Sheets live at `/api/sheets/{id}` (not nested under the campaign), which matches ADR-018's `/api/sheets/:id/portrait`. A sheet's campaign is part of its data.
- `PUT` with the whole content keeps the conflict rule simple: the version guards the entire sheet.
- New error codes: `SHEET_NOT_FOUND` (404), `ACTIVE_SHEET_EXISTS` (409), `NOT_A_PLAYER` (422), `SHEET_ARCHIVED` (422), `SHEET_VERSION_CONFLICT` (409).
- No `@RequirePermission` on any route: sheet rules are relationships, which only `game` can check.

### 10. Retiring `character.sheet.*`

- Remove the four entries from `@meridian/permissions`. Code that names them fails to compile, which finds every user.
- `identity` migration `remove_character_sheet_permissions`: `DELETE FROM user_permission WHERE permission LIKE 'character.sheet.%'`. It runs as the usual one-shot `identity-migrate` before the new `identity` starts. Until then, older code still reads the rows, and the new mapper would drop them anyway.
- **No replacement permission.** ADR-020 planned `game.sheet.*` permissions, but each would only repeat what the GM relationship gives, or give power over every campaign, which ADR-020 rules out for the admin. ADR-020's consequences are updated to match. A `game.campaign.manage-any` for support access stays a possible later step.
- `activity.history.read` stays as it is. The history change decides whether history access becomes a relationship too.
- **Why a migration in the same change:** the catalogue's rule is "never remove a granted permission without migrating the grants". Deleting is the migration here: nothing replaces the grants, and they grant nothing today, because no sheet code was ever built.

### 11. Who enforces what

| Rule | Enforced by |
|---|---|
| See, edit, assign, archive, restore, delete a sheet (§3) | `game` (`SheetPolicy` in the `characters` use cases), reading membership through `CampaignsFacade` |
| One active sheet per player per campaign | `game` (use-case check plus the partial unique index) |
| Version conflicts | `game` (conditional `UPDATE`) |
| Field limits | `game` (domain value objects); `api-schemas` repeats them for the form and the gateway's 400 |
| Showing or hiding edit and GM controls | `web`, from `myAccess` and the campaign's `myMembership`; display only |

### 12. Web

| Route | Screen | At the table on a phone |
|---|---|---|
| `/campaigns/:campaignId` (existing) | gains a **Characters** panel (spec "Characters on the campaign screen"): GM list with assignee, status badge and power-reserve marker, plus a row menu (assign to a player, unassign, archive or restore, delete with confirmation); "New character" opens a dialog asking for the hero name; a player sees their sheets and "Create my character" | yes |
| `/campaigns/:campaignId/sheets/:sheetId` | **Sheet** screen: read view in the paper sheet's layout (name block, four `StatTile`s, `PowerReserveTrack`, text panels, lists), "Edit" opens the form on the same route, archived badge, back link to the campaign | yes, the main at-the-table screen |

- **Edit form** (`frontend-forms`): `TextField` for the names, a new `StepperField` (−6..+6, large touch targets) for each stat, `TextareaField` for the texts, and a new `TextListField` (add, remove and edit items; drag-free, so it works on touch) for the two lists. It submits the whole content with `version`. On `SHEET_VERSION_CONFLICT` it shows a form error with "Reload sheet" and keeps the user's input until they choose to reload.
- **Power reserve:** `PowerReserveTrack` is tappable when `myAccess` allows editing. `useSetPowerReserve` updates the query cache optimistically and rolls back on error, with a toast (`frontend-data`).
- **Flavour lines** are message IDs (`sheet.powerReserve.level.0` … `.5`), taken from the paper sheet: 0 "Fresh and ready", 1 "I'm just getting started!" / "A real hero doesn't fall after the first hit.", 2 "Okay, now it's serious." / "If I have to, I'll show what I can do.", 3 "Even if it breaks me!" / "The cost doesn't matter while people are safe.", 4 "For everyone I protect!" / "I have no right to lose.", 5 "Out of the fight".
- **New UI kit components** (`frontend-ui-kit`, with stories, axe and visual baselines): `StatTile` (label, value with sign, brush styling; red, blue, mustard and red as on the paper), `Stepper` (− value +, keyboard and touch, min and max), `PowerReserveTrack` (levels 0–5, current marked, optional `onSelect`). The stat icons on the paper are artwork. The kit uses simple doodle-style SVGs of its own (fist, leap, plan, megaphone), never copies of the PDF art.
- Player text is shown in elements that get `lang="uk"` when it is Cyrillic (the existing helper from `frontend-ui-kit`).
- `ConfirmDialog` moves from `features/campaigns/ui` to `shared/ui`, because `features/sheets` needs it too (feature-to-feature imports aren't allowed).

### 13. Skills that apply

- **Backend:** `backend-architecture` (new module, facade), `backend-persistence` (table, partial index, conditional update), `backend-grpc-endpoint`, `backend-gateway-endpoint`, `backend-testing`. Not `backend-events` and not `backend-infra-adapter` (no new env or swappable adapter).
- **Frontend:** `frontend-architecture`, `frontend-data` (optimistic update, 409 handling), `frontend-forms` (two new form components), `frontend-ui-kit` (three new components), `frontend-testing`.
- **System tests:** `e2e-testing`.

### 14. ADR and doc changes

- **ADR-020:** in Decision and Consequences, sheet rules are relationships (GM: every sheet in their campaign; player: sheets assigned to them while a member), and `character.sheet.*` is retired with no `game.sheet.*` replacement (§10). Add "players see only their own sheets" and "former members keep their assignment".
- **ADR-019:** examples move from `character.sheet.*` to `game.campaign.create`; add the rule that removing a permission deletes its grants in the same deploy.
- **Open question 1:** resolved by the character-sheets spec (keep a short pointer). Open question 2 notes that the `pc_note_id` column waits for phase 2.
- **Skills:** replace `character.sheet.*`, the `character` service, `characterEnv`, `character_sheet` and `character/v1` in the examples of `backend-architecture`, `backend-gateway-endpoint`, `backend-grpc-endpoint`, `backend-persistence`, `backend-infra-adapter`, `backend-events`, `e2e-testing` and `frontend-architecture`. The examples become `game`, `sheet` and `SheetPolicy`, and the `RequirePermission` example uses `game.campaign.create`.

## Risks / Trade-offs

- **[A former member's sheet stays assigned to them]** → The GM sees "Former member" on the panel and can reassign, unassign or archive it. Until then it counts as that user's active sheet, which is what brings it back if they rejoin.
- **[Last-write-wins on the power reserve]** → Two people tapping at once leaves the later tap. That matches the table: the last call is the current state, and the GM's live view (next changes) will show it.
- **[Whole-content `PUT` makes conflicts coarser than per-field]** → A player and the GM editing different fields at the same moment get a conflict. At this scale that is rare, and the conflict message keeps the user's input. Per-field merging can come later without changing the API shape.
- **[Removing permissions is irreversible for their grants]** → They grant nothing today (no code checks them), and the deploy notes say so. Rolling back the catalogue would bring the names back with no grants, which is harmless.
- **[Two gRPC calls per sheet list]** → Same pattern and cost as the campaign page. The identity call is skipped when no sheet has an assignee.
- **[Players can't see each other's heroes]** → A choice made for this change (a hero's real name may be a secret identity). A party view can be added later as its own requirement.

## Migration Plan

1. Deploy order: `game-migrate` (adds `sheet`), `game`, then `identity-migrate` (deletes `character.sheet.*` grants), `identity`, then `gateway`, then `edge`. Each step is safe with the older next step: older gateways don't call `CharacterService`, and older code drops unknown permission names.
2. **Rollback:** redeploy the previous `gateway` and `edge`. The `sheet` table can stay; nothing else reads it. Deleted grants are not restored, which is harmless (decision 10).

## Open Questions

- Whether the sheet screen's read view and edit form should be one screen with inline editing, or a view plus a separate edit mode. The design starts with a separate edit mode (simpler on a phone). This can change during implementation without touching the specs.
