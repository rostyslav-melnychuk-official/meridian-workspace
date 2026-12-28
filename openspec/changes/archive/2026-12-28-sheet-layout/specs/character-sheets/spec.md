# Spec Delta

## MODIFIED Requirements

### Requirement: Quick power reserve change
The GM and the assigned player SHALL be able to set an active sheet's power reserve on its own, to a level from 0 to 5, without naming a version, and MAY give a reason: free text, trimmed, up to 300 characters, kept as written. It SHALL give the sheet a new version and SHALL change no other field. Setting the level the sheet already has SHALL change nothing.

#### Scenario: Player marks power reserve during play
- **WHEN** the assigned player opens the power reserve pop-up on the sheet screen, chooses level 2 instead of 1 and saves
- **THEN** the pop-up closes, the sheet shows level 2, and the GM sees level 2 on their next load

#### Scenario: Power reserve level is checked
- **WHEN** a power reserve of −1 or 6 is set
- **THEN** the request is refused with 400 `VALIDATION_FAILED` and the level is unchanged

#### Scenario: Reason is optional
- **WHEN** the level is changed with no reason, or with a reason of only spaces
- **THEN** the change is saved with an empty reason

#### Scenario: Reason length is checked
- **WHEN** the level is changed with a reason of 301 characters
- **THEN** the request is refused with 400 `VALIDATION_FAILED` naming the reason, and the level is unchanged

#### Scenario: Setting the same level changes nothing
- **WHEN** the level is set to 2 on a sheet that is already at level 2
- **THEN** the request succeeds, the sheet keeps its version, and no change is recorded

### Requirement: Sheet screen
The web app SHALL have a sheet screen showing every field in the layout of the campaign's paper sheet: names, the four stats, the current power reserve level with its English line, texts and lists. Users who may edit the sheet SHALL get an edit form and a "Change" button for the power reserve; anyone else who sees it, and everyone for an archived sheet, SHALL get it read-only.

#### Scenario: Assigned player opens their sheet
- **WHEN** a player opens the sheet assigned to them
- **THEN** they see every field, can open the edit form, and can open the power reserve pop-up

#### Scenario: Power reserve line is shown
- **WHEN** a sheet with power reserve 2 is shown
- **THEN** the sheet shows level 2 with that level's title and English line, and does not list the other levels

#### Scenario: Version conflict on save
- **WHEN** a user saves the edit form after someone else saved the same sheet
- **THEN** the form says the sheet was changed by someone else and offers to reload it, keeping the user's unsaved input visible until they reload

#### Scenario: Archived sheet is shown read-only
- **WHEN** the assigned player opens an archived sheet
- **THEN** they see it marked as archived, with no edit form and no power-reserve control

### Requirement: Characters on the campaign screen
The campaign screen SHALL have a "Characters" panel. For the GM it SHALL list every sheet with its hero name, assignee (or "Unassigned", or "Former member"), status, four stats and power reserve, with "New character", assign, archive, restore and delete actions. For a player it SHALL list their own sheets with the same stats and power reserve, with "Create my character" when they have no active sheet in the campaign.

#### Scenario: GM sees the table's characters
- **WHEN** the GM opens the campaign screen of a campaign with sheets
- **THEN** the Characters panel lists every sheet with its assignee, status, stats and power reserve, and offers "New character"

#### Scenario: Player without a character creates one
- **WHEN** a player without an active sheet opens the campaign screen, uses "Create my character", enters a hero name and saves
- **THEN** they are taken to the new sheet's screen, where they can edit it

#### Scenario: GM hands a sheet to a player
- **WHEN** the GM creates a character on the campaign screen and assigns it to a player
- **THEN** the panel shows the player's name next to the sheet, and the player sees the sheet on their campaign screen

## ADDED Requirements

### Requirement: Power reserve changes are recorded
Every change of a sheet's power reserve SHALL be recorded with the old level, the new level, the reason, who made it and when, together with the change itself: either both are stored or neither is. Records SHALL be deleted with their sheet. They are not shown or returned anywhere yet.

#### Scenario: Injury is recorded with its reason
- **WHEN** the assigned player changes the level from 1 to 3 with the reason "Бій з Чемпіоном"
- **THEN** one record is stored with levels 1 and 3, that reason exactly as written, the player and the time

#### Scenario: Recovery is recorded
- **WHEN** the GM changes a player's level from 4 to 0 with the reason "Fully recovered"
- **THEN** one record is stored with levels 4 and 0, that reason, the GM and the time

#### Scenario: Refused change is not recorded
- **WHEN** a level change is refused because the sheet is archived
- **THEN** the level is unchanged and no record is stored

#### Scenario: Records go with the sheet
- **WHEN** the GM deletes a sheet with recorded changes
- **THEN** its records are deleted too

### Requirement: Content saves leave the power reserve alone
Saving a sheet's content SHALL keep the power reserve the sheet has, whatever level the request carries, so that every level change after creation is recorded.

#### Scenario: Edit form keeps the level
- **WHEN** a sheet at level 2 is saved with new abilities and a power reserve of 5
- **THEN** the new abilities are saved, the level is still 2, and no change is recorded

### Requirement: Power reserve pop-up
The "Change" button SHALL open a pop-up that lists levels 0 to 5 with the current one selected, and an optional reason field below them. Choosing a level SHALL only select it; the change is made on save. Save SHALL be unavailable while the selected level is the current one. If the change is refused, the pop-up SHALL stay open with the error and the user's input.

#### Scenario: Choosing a level does not save it
- **WHEN** a player opens the pop-up at level 1, chooses level 4 and cancels
- **THEN** the sheet still shows level 1 and nothing was sent

#### Scenario: Save needs a different level
- **WHEN** a player opens the pop-up and has not chosen another level
- **THEN** the current level is marked and save is unavailable

#### Scenario: Refused change keeps the input
- **WHEN** saving fails after a player chose level 3 and wrote a reason
- **THEN** the pop-up stays open, shows the error, and still has level 3 and the reason

### Requirement: Sheet block order
The sheet screen SHALL show names, stats, power reserve, signature moves, abilities, limitations, allies and enemies, and origin, in this order on every screen size and for screen readers. The edit form SHALL list the fields it has in the same order.

#### Scenario: Signature moves come first
- **WHEN** a player opens their sheet
- **THEN** signature moves is the first block after the power reserve, followed by abilities, limitations, allies and enemies, and origin

#### Scenario: Edit form follows the sheet
- **WHEN** a player opens the edit form
- **THEN** its fields are in the sheet's order: names, stats, signature moves, abilities, limitations, allies and enemies, origin

### Requirement: Sheet layout adapts to the screen
On desktop the sheet SHALL show the names beside a portrait frame, the four stats in one row beside the power reserve, signature moves at full width, and the other blocks in pairs. On a 360 px wide phone it SHALL be one column with the four stats still in one row. Until portraits exist, the frame SHALL be empty and hidden from screen readers.

#### Scenario: Sheet layout on desktop
- **WHEN** a sheet is opened on a 1280 px wide screen
- **THEN** the power reserve is beside the stats, signature moves spans the full width, and limitations is beside abilities

#### Scenario: Stats stay in one row on a phone
- **WHEN** a sheet is opened on a 360 px wide phone
- **THEN** the four stats are in one row with readable names and values, and the page does not scroll sideways

### Requirement: Stats in the characters list
In the "Characters" panel, the four stats and the power reserve SHALL come right after the hero name, each as an icon with its value and with its name for screen readers. The power reserve SHALL be visibly set apart from the stats.

#### Scenario: Stats follow the hero name
- **WHEN** a member opens the campaign screen and sees the character "Sketch" with stats +1, +4, +2 and −1 and power reserve 2
- **THEN** right after the name the row shows Brawler +1, Stuntman +4, Tactician +2, Symbol −1 and power reserve 2, each named for screen readers

#### Scenario: Characters list on a phone
- **WHEN** the GM opens the campaign screen on a 360 px wide phone and a character has a long name
- **THEN** the stats and the power reserve move under the name, in one row for the four stats, and the page does not scroll sideways
