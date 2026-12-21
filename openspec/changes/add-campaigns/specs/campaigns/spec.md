# Spec Delta

## Purpose

Lets a GM run a campaign in Meridian: create it, bring players in through an invite link, and keep a list of who is at the table. Campaign membership is the relationship that later decides who may see and edit the campaign's character sheets.

## ADDED Requirements

### Requirement: Create a campaign
A signed-in user holding `campaign.campaign.create` SHALL be able to create a campaign by giving it a name. The name SHALL be trimmed and SHALL be 1 to 80 characters long; it may be in any language and need not be unique. The creator SHALL become the campaign's GM. A user without the permission SHALL be refused with 403 `PERMISSION_REQUIRED`, and nothing SHALL be stored.

#### Scenario: GM creates a campaign
- **WHEN** a user holding `campaign.campaign.create` creates a campaign named "NEW HEROES - MERIDIAN"
- **THEN** the campaign exists with that name, the user is its GM and its only member, and it has an invite link

#### Scenario: Player cannot create a campaign
- **WHEN** a signed-in user without `campaign.campaign.create` creates a campaign
- **THEN** the request is refused with 403 `PERMISSION_REQUIRED` and no campaign is stored

#### Scenario: Campaign name is checked
- **WHEN** a user holding `campaign.campaign.create` creates a campaign whose name is blank or longer than 80 characters after trimming
- **THEN** the request is refused with 400 `VALIDATION_FAILED` on the `name` field and no campaign is stored

#### Scenario: Ukrainian campaign name is kept as written
- **WHEN** a user holding `campaign.campaign.create` creates a campaign named "  Нові герої  "
- **THEN** the campaign's name is "Нові герої"

### Requirement: One GM per campaign
Every campaign SHALL have exactly one GM, its creator, and any number of players. Being a campaign's GM SHALL be a relationship stored with the campaign, not a permission: it SHALL NOT need `campaign.campaign.create` after the campaign exists, and it SHALL give no powers over other campaigns. A user SHALL be a member of a campaign at most once.

#### Scenario: GM keeps their campaign after losing the permission
- **WHEN** the admin revokes `campaign.campaign.create` from a user who is the GM of a campaign
- **THEN** the user is still that campaign's GM and can still rename it and remove its players, but can't create another campaign

#### Scenario: GM of one campaign plays in another
- **WHEN** the GM of campaign A joins campaign B through B's invite link
- **THEN** they are the GM of A and a player in B, and have no GM powers in B

### Requirement: Campaigns are visible only to their members
A signed-in user SHALL see only the campaigns they are a member of. For any other campaign, reading it or acting on it SHALL be refused with 404 `CAMPAIGN_NOT_FOUND`, so a non-member can't tell it exists. No permission, including those the admin holds, SHALL give access to a campaign the user is not a member of.

#### Scenario: Member lists their campaigns
- **WHEN** a user who is the GM of one campaign and a player in another lists their campaigns
- **THEN** they get both campaigns, by name, each with the user's membership (GM or player) and the number of members, and no other campaigns

#### Scenario: Member sees the campaign's members
- **WHEN** a player opens a campaign they are a member of
- **THEN** they see its name, its GM and its players, each with their display name and avatar, and no member's email

#### Scenario: Non-member cannot see a campaign
- **WHEN** a signed-in user who is not a member requests a campaign by its id
- **THEN** the request is refused with 404 `CAMPAIGN_NOT_FOUND`

#### Scenario: Admin cannot see other people's campaigns
- **WHEN** the admin, holding every permission, lists their campaigns or requests a campaign they are not a member of
- **THEN** the list doesn't include it and the request is refused with 404 `CAMPAIGN_NOT_FOUND`

#### Scenario: Signed-out request is refused
- **WHEN** a request without a valid session lists campaigns or requests a campaign
- **THEN** it is refused with 401 `NOT_AUTHENTICATED`

### Requirement: Invite link
Each campaign SHALL have one invite link of the form `/join/<code>`, where the code is random and unguessable (at least 128 bits). Only the GM SHALL see the link. The GM SHALL be able to regenerate it; after that the old code SHALL stop working. Other members SHALL get 403 `CAMPAIGN_GM_REQUIRED` when they try to regenerate it.

#### Scenario: GM sees the invite link
- **WHEN** the GM opens their campaign
- **THEN** they see the campaign's invite link and can copy it

#### Scenario: Player does not see the invite link
- **WHEN** a player opens a campaign they are a member of
- **THEN** the response has no invite code and the screen shows no invite link

#### Scenario: GM regenerates the invite link
- **WHEN** the GM regenerates the invite link
- **THEN** the campaign has a new code, and opening or joining through the old code is refused with 404 `INVITE_NOT_FOUND`

#### Scenario: Player cannot regenerate the invite link
- **WHEN** a player of the campaign regenerates its invite link
- **THEN** the request is refused with 403 `CAMPAIGN_GM_REQUIRED` and the code is unchanged

### Requirement: Join through the invite link
A signed-in user who opens a working invite link SHALL see the campaign's name and its GM's display name, and SHALL be able to join it as a player. Joining SHALL need no permission. Joining a campaign the user is already a member of SHALL change nothing. A signed-out user SHALL be sent to sign in and brought back to the same link. An unknown code SHALL give 404 `INVITE_NOT_FOUND` and SHALL reveal nothing about any campaign.

#### Scenario: Player joins a campaign
- **WHEN** a signed-in user without any permission opens a campaign's invite link and joins
- **THEN** they become a player of that campaign, see it in their campaigns, and the GM sees them in the member list

#### Scenario: Invite preview shows the campaign
- **WHEN** a signed-in user who is not a member opens a working invite link
- **THEN** they see the campaign's name and the GM's display name, and are not yet a member

#### Scenario: Joining twice changes nothing
- **WHEN** a member of a campaign, its GM or a player, joins it again through its invite link
- **THEN** their membership is unchanged (the GM stays GM) and they are taken to the campaign

#### Scenario: Signed-out user signs in from the invite link
- **WHEN** a signed-out user opens a campaign's invite link
- **THEN** they are sent to sign in and, after signing in, return to the same invite link

#### Scenario: Unknown invite code
- **WHEN** a signed-in user opens or joins through an invite code that no campaign has
- **THEN** the request is refused with 404 `INVITE_NOT_FOUND` and the screen says the link doesn't work

### Requirement: Rename a campaign
The GM SHALL be able to rename their campaign, with the same name rules as creation. Other members SHALL be refused with 403 `CAMPAIGN_GM_REQUIRED`.

#### Scenario: GM renames the campaign
- **WHEN** the GM renames their campaign to "Meridian: Season 2"
- **THEN** every member sees the new name

#### Scenario: Player cannot rename the campaign
- **WHEN** a player renames a campaign they are a member of
- **THEN** the request is refused with 403 `CAMPAIGN_GM_REQUIRED` and the name is unchanged

### Requirement: Remove players and leave
The GM SHALL be able to remove any player from their campaign. A player SHALL be able to leave a campaign. The GM SHALL NOT be able to leave or be removed (422 `GM_CANNOT_LEAVE`). Removing a user who is not a member SHALL be refused with 404 `MEMBER_NOT_FOUND`. A player SHALL NOT remove anyone but themselves (403 `CAMPAIGN_GM_REQUIRED`). A removed or departed user SHALL lose sight of the campaign at once and SHALL be able to join again through a working invite link.

#### Scenario: GM removes a player
- **WHEN** the GM removes a player from their campaign
- **THEN** the player is no longer a member, and their next request for the campaign is refused with 404 `CAMPAIGN_NOT_FOUND`

#### Scenario: Player leaves a campaign
- **WHEN** a player leaves a campaign
- **THEN** they are no longer a member and the campaign is gone from their campaigns

#### Scenario: GM cannot leave their campaign
- **WHEN** the GM leaves their own campaign, or is the target of a removal
- **THEN** the request is refused with 422 `GM_CANNOT_LEAVE` and the GM stays

#### Scenario: Player cannot remove another player
- **WHEN** a player removes another player of the same campaign
- **THEN** the request is refused with 403 `CAMPAIGN_GM_REQUIRED` and both stay members

#### Scenario: Removed player rejoins
- **WHEN** a removed player opens the campaign's current invite link and joins
- **THEN** they are a player of the campaign again

### Requirement: Campaign screens
The web app SHALL have, for signed-in users only: a "Campaigns" screen listing the user's campaigns, with a "New campaign" action shown only to holders of `campaign.campaign.create`; a campaign screen with the members, and for the GM the invite link (copy, regenerate), rename and remove; and a join screen for invite links. A "Campaigns" link SHALL be in the header for signed-in users.

#### Scenario: Player sees their campaigns
- **WHEN** a signed-in user without `campaign.campaign.create` opens the Campaigns screen
- **THEN** they see the campaigns they are a member of and no "New campaign" action

#### Scenario: User without campaigns sees how to start
- **WHEN** a signed-in user who is a member of no campaign opens the Campaigns screen
- **THEN** they see that they have no campaigns yet and that a GM's invite link brings them into one

#### Scenario: GM creates a campaign on the Campaigns screen
- **WHEN** a holder of `campaign.campaign.create` uses "New campaign", enters a name and saves
- **THEN** they are taken to the new campaign's screen, where they are the GM and see its invite link

#### Scenario: GM invites a player from a phone
- **WHEN** the GM copies the invite link on the campaign screen at 360 px and a player opens it on their phone and joins
- **THEN** the player lands on the campaign screen as a player, and the GM sees them in the member list after reloading

### Requirement: Campaign screens work at the table
Every campaign screen SHALL work on a 360 px wide phone as well as on desktop, without sideways scrolling. The UI text SHALL be in English; campaign and user names SHALL be shown as written, in any language.

#### Scenario: Campaign screen on a phone
- **WHEN** a player opens a campaign screen on a 360 px wide phone
- **THEN** the campaign name and every member are readable without sideways scrolling, and the "Leave campaign" action can be reached

#### Scenario: Ukrainian names are shown as written
- **WHEN** a member opens a campaign named "Нові герої" whose GM's display name is "Ростислав"
- **THEN** both names are shown exactly as written
