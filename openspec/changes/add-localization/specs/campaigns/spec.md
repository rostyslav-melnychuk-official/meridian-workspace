# Spec Delta

## MODIFIED Requirements

### Requirement: Campaign screens work at the table
Every campaign screen SHALL work on a 360 px wide phone as well as on desktop, without sideways scrolling. The UI text SHALL be in the chosen language (localization spec); campaign and user names SHALL be shown as written, in any language.

#### Scenario: Campaign screen on a phone
- **WHEN** a player opens a campaign screen on a 360 px wide phone
- **THEN** the campaign name and every member are readable without sideways scrolling, and the "Leave campaign" action can be reached

#### Scenario: Ukrainian names are shown as written
- **WHEN** a member opens a campaign named "Нові герої" whose GM's display name is "Ростислав"
- **THEN** both names are shown exactly as written
