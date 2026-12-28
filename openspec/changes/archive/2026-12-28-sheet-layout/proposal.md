# Proposal

## Why

The sheet screen has every field but reads as a stack of equal cards, not as the campaign's paper sheet, and what players need in play (signature moves) sits at the bottom. The power reserve takes the most space on the screen, and a change to it leaves no trace of what happened to the hero. On the campaign screen, the GM has to open each sheet to see a hero's stats.

This is a phase 1 (character management) change. It affects `game`, `gateway` and `web`, plus the UI kit.

## What Changes

- **Layout like the paper sheet.** On desktop, two columns at the top: names beside a portrait frame, then the four stats as one joined strip beside the power reserve. "Played by", the archived badge and "Edit sheet" move to a slim bar above the sheet. On a phone, one column in the same order.
- **New order of the large blocks:** signature moves (full width, first), abilities, limitations, allies and enemies, origin. The edit form uses the same order.
- **Portrait frame.** An empty, decorative frame keeps the portrait's place until portraits arrive.
- **Compact power reserve.** The sheet shows only the current level (number, title, line) and a "Change" button. The button opens a pop-up with the existing six-level track and an optional free-text reason. Nothing changes until the user saves.
- **Reasons are stored.** Every level change is kept with its old and new level, its reason, who made it and when.
- **Saving the edit form no longer touches the power reserve**, so a level can't change without being recorded.
- **Stats in the Characters list.** On the campaign screen, each character shows its four stats and its power reserve right after the hero name, for the GM and for players.

**Out of scope**
- Showing, editing or deleting recorded changes, and any API to read them. A later change builds that.
- A "full recovery" button: choose level 0 and write a reason.
- Links from a reason to villains, heroes or issues.
- Portrait upload (ADR-018).
- Kafka events, the `activity` service and live updates.
- The empty speech bubble on the paper sheet.
- Changing stats or the power reserve from the Characters list, and sorting or filtering it.
- Changes to other screens.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `character-sheets`: the quick power reserve change becomes a pop-up with an optional reason; level changes are recorded; content saves leave the level alone; the sheet screen's layout and block order are specified; the Characters list shows stats.

## Impact

- **Contracts:** `SetPowerReserveRequest` gets an optional `reason` in `proto/meridian/game/v1` and in `packages/api-schemas`. `SheetSummary` gets the four stats in both. All are additive.
- **`game`:** new table `power_reserve_change` (migration), sheet domain, `SetPowerReserve` and `UpdateSheet` use cases, sheet repository.
- **`gateway`:** passes the reason and the list's stats through.
- **`packages/ui`:** a joined stat strip, a compact stat row, a compact power reserve display and a portrait frame, with stories and visual baselines.
- **`web`:** sheet screen, edit form order, the new pop-up, Characters panel rows.
- **`apps/e2e`:** the flow that taps a level now uses the pop-up.
- **Docs:** ADR-007's table list and ADR-020 (reasons are owned by `game`).
