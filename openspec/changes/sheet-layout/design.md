# Design

## Context

See proposal.md for why. What shapes the approach:

- `SetPowerReserve` already exists end to end: `PUT /api/sheets/{sheetId}/power-reserve` → gRPC → `game`. It names no version, retries on a conflict, and always makes a new version, even for the same level.
- `UpdateSheet` replaces the whole `SheetContent`, including `power_reserve`. The edit form has no field for it, but sends back the level it loaded, and an API caller could send any level.
- `SheetRepository.save` is a single conditional `UPDATE`. There is no outbox in `game` yet.
- The web app's level change is optimistic: one tap on `PowerReserveTrack` sends it.
- The visual reference is the paper sheet PDF in the GM's vault. It stays out of the repo, and its artwork isn't copied.

Skills that apply: `backend-architecture`, `backend-persistence`, `backend-grpc-endpoint`, `backend-gateway-endpoint`, `backend-testing`, `frontend-architecture`, `frontend-data`, `frontend-forms`, `frontend-ui-kit`, `frontend-testing`, `e2e-testing`.

## Goals / Non-Goals

**Goals:**
- No level change after creation can be stored without its record.
- Records hold enough for a later history screen without a backfill.
- The new look lives in the UI kit; feature code only composes it.

**Non-Goals:**
- A read model, RPC or endpoint for the records.
- Preparing events or an outbox for them.

## Decisions

### 1. `game` owns the records, in its own table

| `power_reserve_change` | |
|---|---|
| `id` | uuid, primary key |
| `sheet_id` | uuid, foreign key to `sheet`, `ON DELETE CASCADE` |
| `sheet_version` | integer, the version this change gave the sheet; unique with `sheet_id` |
| `from_level`, `to_level` | smallint, each checked 0–5 and checked to differ |
| `reason` | text, empty when none |
| `changed_by` | uuid, identity user id, no foreign key |
| `created_at` | timestamptz |

`sheet_version` gives a strict order even when two changes share a timestamp, and lets a later event refer to the same change.

**Alternative: `activity`'s change history (ADR-002, ADR-005).** Rejected for the reason text. `activity` is a rebuildable projection that isn't backed up, while a reason is content a player wrote that exists nowhere else. When `game.sheet.v1` events arrive, `activity` can still list level changes. ADR-007 (table list) and ADR-020 (ownership) are updated to say this.

**Alternative: a JSON column on `sheet`.** Rejected: it grows with every change and is loaded on every read.

### 2. The change and its record are written together

- `Sheet.changePowerReserve(level, reason, by, id, now)` returns the next sheet and a `PowerReserveChange`, or nothing to save when the level is the same.
- A new port method, `SheetRepository.savePowerReserve(sheet, expectedVersion, change)`, does the conditional update and the insert in one transaction, as `PrismaCampaignRepository.create` does with its two rows. One method makes it impossible to forget the record.
- Each retry on a version conflict re-reads the sheet and rebuilds the change, so `from_level` is always the level that was actually replaced.
- The port gets no read method, because nothing in the product reads records yet. The repository contract suite takes a `changesOf(sheetId)` helper from each harness instead.

### 3. Content saves keep the stored level

`Sheet.withContent` keeps the sheet's own power reserve. The field stays in `SheetContent`, because reads and creation use it and removing it from a published `v1` message would be breaking. The proto and Zod comments say `UpdateSheet` ignores it. It is still validated, so existing 400 behaviour doesn't change.

**Alternative: refuse a different level with an error.** Rejected: an old browser tab would fail to save for a field its user never touched.

A new sheet created above level 0 gets no record: that is a starting value, not a change.

### 4. Contract changes, none breaking

| Contract | Change |
|---|---|
| `SetPowerReserveRequest` (proto) | `string reason = 3`; empty when none. Trimmed, up to 300 characters |
| `PUT /api/sheets/{sheetId}/power-reserve` | optional `reason` in the body, default `''` |
| `SheetSummary` (proto) | `int32 brawler = 7`, `stuntman = 8`, `tactician = 9`, `symbol = 10` |
| `GET /api/campaigns/{campaignId}/sheets` | each summary gains `brawler`, `stuntman`, `tactician`, `symbol` |
| Other responses, Kafka | unchanged |

Reasons use the same limit and code-point counting as list items. Older clients that send no reason keep working. The reason is never logged; the existing log line keeps the sheet, actor and level.

**Who enforces access:** `game`, through `SheetPolicy.requireEdit`, as today. No permission is added.

### 5. The pop-up is a form that saves on submit

- "Change" opens a `Dialog` with `PowerReserveTrack`, a two-row reason `TextareaField`, Save and Cancel.
- The change is no longer optimistic. The pop-up shows a loading state, closes on success and stays open on an error. Closing at once and rolling back would lose the reason the user typed.
- `useSetPowerReserve` becomes a plain mutation that stores the returned sheet. Its tap-ordering scope goes away.
- `usePowerReserveDialog` owns the form (`frontend-forms`). It passes `level` and `onLevelChange` as props, so the feature UI doesn't import React Hook Form. The dialog has its own container and `FormProvider`, separate from the edit form's, and `SheetScreen` receives it as a slot.

**Alternative: − / + buttons on the sheet.** Discussed and dropped: the pop-up reuses the existing track, shows what each level means before saving, and handles jumps like +2 in one step.

### 6. Layout

Desktop (`md` and up):

```
[ played by · archived                    Edit sheet ]
[ names                         ] [ portrait frame   ]
[ stats strip                   ] [ power reserve    ]
[ signature moves                                    ]
[ abilities             ] [ limitations              ]
[ allies and enemies    ] [ origin                   ]
```

The top two rows are about 60/40 like the paper; the lower pairs are equal. On a phone it is one column in the same order, with a small portrait frame beside the names. DOM order is the phone order, so screen readers and the keyboard follow it.

- **Names:** black label tags beside the names on ruled lines. The hero name stays the `h1`.
- **Stats:** four frames joined into one strip, four across even at 360 px (about 80 px each).
- **Signature moves:** red frame, red dots, red-on-black title. **Allies and enemies:** aged paper, ink dots.
- **Abilities, limitations, origin:** aged paper with ruled lines. The paper's single shared sheet is split, because the agreed order puts allies and enemies before origin.
- **Decoration:** a few existing `Doodle`s at panel edges, `aria-hidden`.

### 7. UI kit changes

- `StatStrip`: joins `StatTile`s into one frame; `StatTile` gets a borderless variant for it.
- `PowerReserveCurrent`: marker, title, line and an action slot. It shares the level → colour mapping with `PowerReserveTrack`, so a level has the same colour in both.
- `PortraitFrame`: a tilted, taped frame with optional children; empty and hidden from screen readers for now. `add-sheet-portraits` fills it.
- `Panel`: an `accent="red"` variant for the signature moves frame.

- `StatRow`: the four stats as small icon and signed value pairs on one line, each with its name for screen readers. It uses the same icons and accents as `StatTile`.

### 8. Stats in the Characters list

Each row becomes: hero name (and archived badge), `StatRow`, a wider gap, the power reserve badge; then the assignee on the next line.

```
Sketch   ✊+1  🏃+4  🧠+2  📣−1      [⚡ 2]    ⋮
(avatar) Rostyslav
```

On a phone the stats and the badge wrap under the name. The badge shows a bolt icon and the level, with "Power reserve N" as its text for screen readers. The wider gap, the filled badge and its colour by level keep it from reading as a fifth stat.

`game` already loads the whole sheet to build a summary, so the stats cost no extra query. Who sees which sheet doesn't change: players still get only their own.

**Alternative: the web app fetches each sheet for its stats.** Rejected: one request per row for four numbers.

### 9. Screens

No new routes. The sheet screen, its pop-up, the edit form and the campaign screen's Characters panel change, and all are used at the table on a phone.

## Risks / Trade-offs

- [Changing a level now takes at least three taps instead of one] → Accepted: it prevents accidental changes and gives the reason a place. The reason stays optional.
- [The pop-up is taller than a small phone, more so with the keyboard open] → The dialog scrolls. Checked at 360 × 640 with the reason focused.
- [Reasons are stored but nobody can see them, so a bug could go unnoticed] → Integration tests read the table directly, and the final check inspects a real row.
- [An API caller sends a level through `UpdateSheet` and it is ignored] → Documented in the contracts. The web app is the only client.
- [An empty portrait frame looks unfinished] → It is small on phones, and portraits are the next planned change.

## Migration Plan

1. `game-migrate` adds the empty table; no backfill, since past reasons don't exist.
2. Deploy `game`, then `gateway`, then `edge`. Each works with the older next step: an older gateway sends no reason and ignores the summary's stats. The order matters: a new gateway on an older `game` would show every stat as 0.
3. Rollback: older code ignores the table, so it can stay. Level changes made while rolled back have no record.
