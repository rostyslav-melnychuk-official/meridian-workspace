# character-sheets Specification

## Purpose

Gives every hero in a campaign a digital character sheet, modelled on the campaign's paper sheet: the GM creates sheets and hands them to players, each player keeps their own hero up to date on their phone at the table, and the GM sees every sheet of the campaign.

## Requirements

### Requirement: Sheet content
A sheet SHALL hold: hero name (required, trimmed, 1–80 characters); real name (optional, trimmed, up to 80); stats Brawler, Stuntman, Tactician and Symbol (integers from −6 to +6, 0 when new); power reserve (an integer from 0, fresh, to 5, out of the fight; 0 when new); origin, abilities and limitations (plain text, up to 2000 characters each); and signature moves and allies and enemies (lists of up to 20 plain-text items, each trimmed and 1–300 characters).

#### Scenario: New sheet starts blank
- **WHEN** a sheet is created with only the hero name "Sketch"
- **THEN** its real name and texts are empty, its lists are empty, every stat is 0 and its power reserve is 0

#### Scenario: Sheet content is checked
- **WHEN** a sheet is saved with a blank hero name, a stat of 7 or −7, a power reserve of 6, an origin of 2001 characters, or 21 signature moves
- **THEN** the request is refused with 400 `VALIDATION_FAILED` naming each invalid field, and nothing is stored

#### Scenario: Blank list items are dropped
- **WHEN** a sheet is saved with signature moves "  Ink storm  ", "" and "   "
- **THEN** its signature moves are exactly "Ink storm"

#### Scenario: Player content is kept as written
- **WHEN** a sheet is saved with the real name "Рен Оказакі" and the abilities "Тіло виділяє чорнила – ними я малюю"
- **THEN** both are returned exactly as written, with line breaks in texts preserved

### Requirement: Sheets belong to one campaign
Every sheet SHALL belong to exactly one campaign, fixed when it is created. A sheet SHALL be assigned to at most one player of that campaign, or to no one. Every sheet SHALL have a status, `active` or `archived`; a new sheet is `active`.

#### Scenario: Sheet stays in its campaign
- **WHEN** the GM of two campaigns creates a sheet in campaign A
- **THEN** the sheet is listed in campaign A and never in campaign B

### Requirement: GM creates sheets
The GM of a campaign SHALL be able to create a sheet in it. A sheet the GM creates SHALL be unassigned. Creating needs no permission. A non-member SHALL be refused with 404 `CAMPAIGN_NOT_FOUND`.

#### Scenario: GM creates a sheet
- **WHEN** the GM of a campaign creates a sheet with the hero name "Sketch"
- **THEN** the campaign has an active, unassigned sheet named "Sketch" that only the GM sees

#### Scenario: Non-member cannot create a sheet
- **WHEN** a signed-in user who is not a member of a campaign creates a sheet in it
- **THEN** the request is refused with 404 `CAMPAIGN_NOT_FOUND` and nothing is stored

### Requirement: Player creates their own sheet
A player of a campaign SHALL be able to create a sheet in it, which SHALL be assigned to them. A player who already has an active sheet in that campaign SHALL be refused with 409 `ACTIVE_SHEET_EXISTS`.

#### Scenario: Player creates their own sheet
- **WHEN** a player without an active sheet in a campaign creates a sheet named "Sketch" in it
- **THEN** the campaign has an active sheet named "Sketch" assigned to that player

#### Scenario: Player already has an active sheet
- **WHEN** a player who already has an active sheet in a campaign creates another one in it
- **THEN** the request is refused with 409 `ACTIVE_SHEET_EXISTS` and nothing is stored

### Requirement: One active sheet per player per campaign
A player SHALL have at most one active sheet assigned to them in a campaign. Any action that would give them a second one (create, assign or restore) SHALL be refused with 409 `ACTIVE_SHEET_EXISTS` and SHALL change nothing. A player MAY have any number of archived sheets, and active sheets in other campaigns.

#### Scenario: Assigning a second active sheet is refused
- **WHEN** the GM assigns an active sheet to a player who already has another active sheet in the campaign
- **THEN** the request is refused with 409 `ACTIVE_SHEET_EXISTS` and both sheets keep their assignments

#### Scenario: Sheets in different campaigns
- **WHEN** a player who has an active sheet in campaign A creates their own sheet in campaign B
- **THEN** they have one active sheet in each campaign

### Requirement: GM assigns sheets
The GM SHALL be able to assign any sheet in their campaign to a player of the campaign, move it to another player, or unassign it. The assignee SHALL be a current player of the campaign; anyone else, the GM included, SHALL be refused with 422 `NOT_A_PLAYER`. A player SHALL be refused with 403 `CAMPAIGN_GM_REQUIRED`, even for their own sheet.

#### Scenario: GM assigns a sheet to a player
- **WHEN** the GM assigns an unassigned sheet to a player of the campaign
- **THEN** the sheet is assigned to that player, who now sees and edits it

#### Scenario: GM moves a sheet to another player
- **WHEN** the GM assigns a sheet assigned to player A to player B
- **THEN** player B sees and edits it, and player A's next request for it is refused with 404 `SHEET_NOT_FOUND`

#### Scenario: GM unassigns a sheet
- **WHEN** the GM unassigns a sheet
- **THEN** it is unassigned and only the GM sees it

#### Scenario: Assignee must be a player
- **WHEN** the GM assigns a sheet to a user who is not a member of the campaign, or to themselves
- **THEN** the request is refused with 422 `NOT_A_PLAYER` and the assignment is unchanged

#### Scenario: Player cannot assign sheets
- **WHEN** a player assigns or unassigns their own sheet
- **THEN** the request is refused with 403 `CAMPAIGN_GM_REQUIRED` and the assignment is unchanged

### Requirement: Who sees a sheet
The GM of a campaign SHALL see every sheet in it. A player SHALL see only the sheets assigned to them, active or archived, while they are a member of the campaign. Anything else, including another player's sheet, an unassigned sheet and any sheet of a campaign the user isn't a member of, SHALL be refused with 404 `SHEET_NOT_FOUND`, whatever permissions the user holds. Listing the sheets of a campaign SHALL return only the sheets the user sees.

#### Scenario: GM lists every sheet
- **WHEN** the GM lists the sheets of a campaign with an unassigned sheet, two players' active sheets and an archived sheet
- **THEN** they get all four, each with its hero name, status, power reserve and assignee's display name

#### Scenario: Player lists only their own sheets
- **WHEN** a player lists the sheets of a campaign in which they have one active and one archived sheet, and other players have sheets
- **THEN** they get exactly their two sheets

#### Scenario: Player cannot see another player's sheet
- **WHEN** a player requests a sheet assigned to another player of the same campaign
- **THEN** the request is refused with 404 `SHEET_NOT_FOUND`

#### Scenario: Player cannot see an unassigned sheet
- **WHEN** a player requests an unassigned sheet of their campaign
- **THEN** the request is refused with 404 `SHEET_NOT_FOUND`

#### Scenario: Admin cannot see other people's sheets
- **WHEN** the admin, holding every permission, requests a sheet of a campaign they are not a member of, or lists that campaign's sheets
- **THEN** the sheet request is refused with 404 `SHEET_NOT_FOUND` and the list request with 404 `CAMPAIGN_NOT_FOUND`

#### Scenario: Signed-out request is refused
- **WHEN** a request without a valid session lists sheets or requests a sheet
- **THEN** it is refused with 401 `NOT_AUTHENTICATED`

### Requirement: Who edits a sheet
The GM SHALL be able to edit every field of any active sheet in their campaign. A player SHALL be able to edit every field of an active sheet assigned to them. Editing needs no permission. Editing an archived sheet SHALL be refused with 422 `SHEET_ARCHIVED`.

#### Scenario: Player edits a sheet assigned to them
- **WHEN** a player changes the hero name, a stat and the abilities of the active sheet assigned to them
- **THEN** the changes are saved and the GM sees them

#### Scenario: GM edits a player's sheet
- **WHEN** the GM changes the limitations of a sheet assigned to a player
- **THEN** the change is saved and the player sees it

#### Scenario: Player cannot edit a sheet assigned to someone else
- **WHEN** a player edits a sheet assigned to another player of the same campaign
- **THEN** the request is refused with 404 `SHEET_NOT_FOUND` and the sheet is unchanged

#### Scenario: Archived sheet is read-only
- **WHEN** the GM or the assigned player edits an archived sheet
- **THEN** the request is refused with 422 `SHEET_ARCHIVED` and the sheet is unchanged

### Requirement: Edits do not overwrite each other
Every saved change SHALL give the sheet a new version. Saving a sheet SHALL name the version it was edited from; if the sheet has changed since, the save SHALL be refused with 409 `SHEET_VERSION_CONFLICT`, change nothing, and the web app SHALL offer to reload the sheet.

#### Scenario: Stale save is refused
- **WHEN** the GM and the assigned player both open version 3 of a sheet, the player saves, and then the GM saves
- **THEN** the player's save makes version 4, and the GM's save is refused with 409 `SHEET_VERSION_CONFLICT` with the player's change kept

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

### Requirement: Archive and restore sheets
The GM SHALL be able to archive any active sheet in their campaign and restore any archived one. An archived sheet SHALL keep its content and assignee, and SHALL stay visible to the GM and its assignee. Restoring a sheet whose assignee already has an active sheet in the campaign SHALL be refused with 409 `ACTIVE_SHEET_EXISTS`. A player SHALL be refused with 403 `CAMPAIGN_GM_REQUIRED`.

#### Scenario: GM archives a fallen hero
- **WHEN** the GM archives the active sheet assigned to a player
- **THEN** the sheet is archived and read-only, the player still sees it, and the player can create a new sheet in the campaign

#### Scenario: GM restores an archived sheet
- **WHEN** the GM restores an archived sheet whose assignee has no active sheet in the campaign
- **THEN** the sheet is active and editable again

#### Scenario: Restoring a second active sheet is refused
- **WHEN** the GM restores an archived sheet whose assignee already has an active sheet in the campaign
- **THEN** the request is refused with 409 `ACTIVE_SHEET_EXISTS` and the sheet stays archived

#### Scenario: Player cannot archive their sheet
- **WHEN** a player archives the sheet assigned to them
- **THEN** the request is refused with 403 `CAMPAIGN_GM_REQUIRED` and the sheet stays active

### Requirement: Delete sheets
The GM SHALL be able to delete any sheet in their campaign, after confirming in the web app. A deleted sheet SHALL be gone for everyone. A player SHALL be refused with 403 `CAMPAIGN_GM_REQUIRED`.

#### Scenario: GM deletes a sheet
- **WHEN** the GM deletes a sheet and confirms
- **THEN** the sheet no longer exists, and requesting it gives 404 `SHEET_NOT_FOUND` to everyone

#### Scenario: Player cannot delete their sheet
- **WHEN** a player deletes the sheet assigned to them
- **THEN** the request is refused with 403 `CAMPAIGN_GM_REQUIRED` and the sheet still exists

### Requirement: Removed players lose their sheets until they return
When a player is removed from a campaign or leaves it, their sheets SHALL stay assigned to them, and they SHALL lose sight of them at once. The GM SHALL see such a sheet as assigned to a former member, and SHALL be able to reassign or unassign it. A former member who joins again SHALL see their sheets again.

#### Scenario: Removed player loses access to their sheet
- **WHEN** the GM removes a player who has an active sheet in the campaign
- **THEN** the player's next request for the sheet is refused with 404 `SHEET_NOT_FOUND`, and the GM sees the sheet as assigned to a former member

#### Scenario: Returning player gets their sheet back
- **WHEN** a removed player joins the campaign again through its invite link
- **THEN** they see and edit their sheet again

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

### Requirement: Sheet screens work at the table
The characters panel and the sheet screen, including the edit form, SHALL work on a 360 px wide phone as well as on desktop, without sideways scrolling. Every action SHALL be reachable by touch. The UI text SHALL be in English; what players write SHALL be shown as written, in any language.

#### Scenario: Sheet screen on a phone
- **WHEN** a player opens their sheet on a 360 px wide phone
- **THEN** every field is readable without sideways scrolling, and the power reserve control and the edit action can be reached by touch

#### Scenario: Ukrainian sheet content is shown as written
- **WHEN** a player opens a sheet whose real name is "Рен Оказакі"
- **THEN** the name is shown exactly as written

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
