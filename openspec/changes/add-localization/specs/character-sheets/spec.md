# Spec Delta

## MODIFIED Requirements

### Requirement: Sheet screen
The web app SHALL have a sheet screen showing every field in the layout of the campaign's paper sheet: names, the four stats, the current power reserve level with its line in the chosen language, texts and lists. Users who may edit the sheet SHALL get an edit form and a "Change" button for the power reserve; anyone else who sees it, and everyone for an archived sheet, SHALL get it read-only.

#### Scenario: Assigned player opens their sheet
- **WHEN** a player opens the sheet assigned to them
- **THEN** they see every field, can open the edit form, and can open the power reserve pop-up

#### Scenario: Power reserve line is shown
- **WHEN** a sheet with power reserve 2 is shown
- **THEN** the sheet shows level 2 with that level's title and line in the chosen language, and does not list the other levels

#### Scenario: Version conflict on save
- **WHEN** a user saves the edit form after someone else saved the same sheet
- **THEN** the form says the sheet was changed by someone else and offers to reload it, keeping the user's unsaved input visible until they reload

#### Scenario: Archived sheet is shown read-only
- **WHEN** the assigned player opens an archived sheet
- **THEN** they see it marked as archived, with no edit form and no power-reserve control

### Requirement: Sheet screens work at the table
The characters panel and the sheet screen, including the edit form, SHALL work on a 360 px wide phone as well as on desktop, without sideways scrolling. Every action SHALL be reachable by touch. The UI text SHALL be in the chosen language (localization spec); what players write SHALL be shown as written, in any language.

#### Scenario: Sheet screen on a phone
- **WHEN** a player opens their sheet on a 360 px wide phone
- **THEN** every field is readable without sideways scrolling, and the power reserve control and the edit action can be reached by touch

#### Scenario: Ukrainian sheet content is shown as written
- **WHEN** a player opens a sheet whose real name is "Рен Оказакі"
- **THEN** the name is shown exactly as written
