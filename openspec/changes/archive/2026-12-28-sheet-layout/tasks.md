# Tasks

## 1. Decisions and contracts

- [x] 1.1 Update ADR-007 (`game` table list gains `PowerReserveChange`) and ADR-020 (`game` owns level changes and their reasons; `activity` may list level changes later but doesn't own reasons); verify by reading both sections against design §1.
- [x] 1.2 `character_service.proto`: `SetPowerReserveRequest.reason = 3`; comments on the reason's rules, on the same level changing nothing, and on `UpdateSheet` ignoring `power_reserve`; verify `pnpm buf:lint`, `pnpm buf:format`, `pnpm buf:breaking` and `pnpm generate`.
- [x] 1.3 `packages/api-schemas`: `PowerReserveReasonSchema` (trimmed, ≤ 300 code points, message ID) and an optional `reason` defaulting to `''` in `SetPowerReserveRequest`; verify schema tests "character-sheets › Reason is optional" and "character-sheets › Reason length is checked" (Cyrillic counted by code point).
- [x] 1.4 `SheetSummary` gains the four stats in `character_service.proto` (fields 7–10) and in `packages/api-schemas`; verify the Buf checks, `pnpm generate`, schema tests and typecheck.

## 2. game

- [x] 2.1 Domain: `PowerReserveChange`, `Sheet.changePowerReserve` (design §2), and `Sheet.withContent` keeping the level (design §3); verify unit tests "character-sheets › Setting the same level changes nothing", "character-sheets › Edit form keeps the level", "character-sheets › Reason is optional" and "character-sheets › Reason length is checked" (domain side).
- [x] 2.2 Prisma model and migration `power_reserve_change` with its checks, unique (`sheet_id`, `sheet_version`) and cascade; verify `prisma migrate dev` applies to the local `game` database.
- [x] 2.3 `SheetRepository.savePowerReserve` in the port, the in-memory fake and `PrismaSheetRepository`, with contract cases (stores both; a stale version stores neither; deleting the sheet deletes its records); verify the suite against the fake and against Postgres (`pnpm test:int`), including "character-sheets › Records go with the sheet" and a failed insert rolling the level back.
- [x] 2.4 `SetPowerReserveUseCase` takes the reason, saves the change, and skips saving for the same level; verify unit tests "character-sheets › Injury is recorded with its reason", "character-sheets › Recovery is recorded", "character-sheets › Refused change is not recorded", "character-sheets › Power reserve level is checked", that a retry records the level actually replaced, and that the log line has no reason.
- [x] 2.5 gRPC controller and mapper pass the reason; verify mapper tests and the in-process e2e test: a level change with a reason succeeds, 301 characters gives `INVALID_ARGUMENT` + `VALIDATION_FAILED`, and a request with no reason still works.
- [x] 2.6 The gRPC mapper's `summary` returns the stats; verify the mapper test (including a negative stat) and that the in-process e2e test's list has them.

## 3. gateway

- [x] 3.1 Pass `reason` through the controller, `CharacterClient` port, gRPC adapter and fake; verify gateway e2e tests: reason forwarded, missing reason becomes empty, 301 characters → 400 `VALIDATION_FAILED` naming `reason`, and `/api/docs-json` shows the field.
- [x] 3.2 Pass the stats through `GameSheetSummary` and the mapper; verify the mapper test and the gateway e2e test of the sheet list.

## 4. UI kit

- [x] 4.1 `StatStrip` and the borderless `StatTile` variant, with stories (mixed values, −6 and +6, 360 px); verify `pnpm --filter @meridian/ui test` and update visual baselines.
- [x] 4.2 `PowerReserveCurrent`, with the level colours shared with `PowerReserveTrack`, and stories (each level, with and without an action, 360 px); verify story tests with axe and visual baselines.
- [x] 4.3 `PortraitFrame` and `Panel accent="red"`, with stories (empty frame, frame with an image, accent panel with a long Ukrainian list); verify story tests with axe and visual baselines.
- [x] 4.4 `StatRow`, with stories (mixed values, −6 and +6, 360 px); verify story tests with axe (each stat has its name) and visual baselines.
- [x] 4.5 Add the new components to the `frontend-ui-kit` skill where it describes the sheet's look; verify the names match the exports in `packages/ui/src/index.ts`.

## 5. Web

- [x] 5.1 `setPowerReserve` API call and `useSetPowerReserve` take `{ level, reason }` and are no longer optimistic; update the MSW handler; verify hook tests (sends the reason, stores the returned sheet and refreshes the campaign's list, leaves the cache alone on an error).
- [x] 5.2 `PowerReserveDialog`, `usePowerReserveDialog` and its container (design §5), with message IDs; verify snapshots (open, error) and behaviour tests "character-sheets › Choosing a level does not save it", "character-sheets › Save needs a different level", "character-sheets › Refused change keeps the input" and "character-sheets › Player marks power reserve during play"; axe-clean.
- [x] 5.3 Sheet read view in the new layout and order (design §6), including the top bar, portrait frame, `StatStrip` and `PowerReserveCurrent`; verify updated snapshots and behaviour tests "character-sheets › Assigned player opens their sheet", "character-sheets › Power reserve line is shown", "character-sheets › Archived sheet is shown read-only" and "character-sheets › Signature moves come first"; axe-clean.
- [x] 5.4 Loading skeleton in the new layout and edit form fields in the new order; verify snapshots and "character-sheets › Edit form follows the sheet"; "character-sheets › Version conflict on save" still passes.
- [x] 5.5 Characters panel rows with `StatRow` and, after a wider gap, the power reserve badge (bolt icon and level, named for screen readers) after the name (design §8), with updated fixtures and MSW data; verify updated snapshots and behaviour tests "character-sheets › Stats follow the hero name" and "character-sheets › GM sees the table's characters"; axe-clean.
- [x] 5.6 Compare the screen with the paper sheet using Playwright MCP at 360 × 640 and 1280 px: read view, pop-up with the reason focused, edit form, long Ukrainian content, an empty sheet and the Characters panel; verify no sideways scroll and that Save can be reached in the pop-up.

## 6. System tests

- [x] 6.1 `apps/e2e`: `setPowerReserveRes` takes an optional reason; "GM hands a sheet to a player" (`@smoke`) changes the level through the pop-up with a reason; add "character-sheets › Edit form keeps the level", "character-sheets › Reason length is checked" and "character-sheets › Setting the same level changes nothing" (api); verify in the `phone` and `desktop` projects.
- [x] 6.2 Browser tests "character-sheets › Sheet layout on desktop" (desktop, by comparing element positions) and "character-sheets › Stats stay in one row on a phone" (phone, 360 px, no sideways scroll), and "character-sheets › Characters list on a phone" (phone, 360 px, long hero name); verify `pnpm test:system` against the e2e stack.

## 7. Integration check

- [x] 7.1 Run `pnpm turbo run lint typecheck test test:e2e build`, `pnpm test:int`, `pnpm buf:lint`, `pnpm buf:breaking`, `pnpm env:check`, `pnpm format:check` and `pnpm test:system`. Then, at http://localhost:8080 as `player1`, change a level from 1 to 3 with a Ukrainian reason, and check the row in `power_reserve_change`.

## Workflow follow-up

- Review and merge, then archive this change and start the next spec in a new worktree.
- Later changes: `add-sheet-portraits` fills the frame; another shows the recorded changes.
