# Proposal

## Why

Character sheets will belong to a campaign: the campaign decides who the GM is, which players are at the table, and so who may see, assign and edit a sheet. Building sheets first and attaching them to campaigns later would mean a nullable `campaignId`, a migration into a default campaign, and rewriting every sheet rule. So campaigns come first, before the `character` service exists. This reverses the "defer campaigns" leaning of ADR open question 12.

"Player", "GM" and "admin" are business terms, not roles in code (ADR-019). In this change:

- **Player:** any signed-in user. They need no permission; joining a campaign through its invite link makes them a player of that campaign.
- **GM:** a user who holds `campaign.campaign.create`. Creating a campaign makes them its GM. Being the GM of a campaign is a relationship stored by `campaign`, not a permission, so one user can be the GM of one campaign and a player in another.
- **Admin:** whoever holds `identity.permission.manage` (the `ADMIN_EMAIL` user). The admin grants `campaign.campaign.create`, and gets no access to other people's campaigns.

## What Changes

Phase 1 (character management). Services: the new `campaign`, plus `identity`, `gateway`, `web`, `packages/permissions`, `packages/api-schemas`, `apps/e2e`, the compose stacks and CI.

- **New permission `campaign.campaign.create`** (grantable). Admin setup gives it to the `ADMIN_EMAIL` user like every other catalogue permission.
- **New `campaign` service** (NestJS gRPC, its own `campaign` database). It owns campaigns, their members and invite codes, and enforces every campaign rule.
- **Create a campaign.** A holder of `campaign.campaign.create` creates a campaign with a name and becomes its GM. Each campaign has exactly one GM, its creator. Losing the permission later does not remove them as GM of the campaigns they already have.
- **Campaigns are visible only to their members.** A member sees the campaign, its GM and its players. A non-member, the admin included, gets "not found".
- **Invite link.** Each campaign has one invite link (`/join/<code>`). The GM sees it, copies it and can regenerate it, which stops the old link working. A signed-in user who opens a working link sees the campaign's name and GM and can join as a player. Joining again changes nothing.
- **Members.** The GM renames the campaign and removes players. A player leaves a campaign. The GM can't leave or be removed. A removed player can come back through a working invite link.
- **Member names come from `identity`.** New RPC `identity.GetUserProfiles` (display name and avatar only, never email, for any signed-in caller). The gateway combines it with the member list from `campaign`.
- **Web screens.** "Campaigns" (your campaigns, plus "New campaign" if you hold the permission), a campaign page (members; for the GM, the invite link, rename and remove), and the join page. All are signed-in only and work on a phone at 360 px. A "Campaigns" link goes in the header.
- **Infrastructure and docs.** Compose (dev and e2e) and CI build, migrate and run `campaign`. New ADR-020 (campaigns, membership as a relationship, invite links). ADR-002, the overview, the delivery-phases table, ADR-019's "Later: scoped grants", open question 12 and `CLAUDE.md` are updated.

### Out of scope

- **Character sheets and their statuses** (`active` / `archived`, one active character per player per campaign). They come in the next change, `add-character-sheets`, which also replaces the global `character.sheet.*` permissions with campaign-membership rules.
- **Kafka events from `campaign`** (`campaign.membership.v1`). As with `identity`'s events, they arrive with their first consumer (`character`), which backfills existing members.
- **Deleting or archiving a campaign**, transferring it to another GM, co-GMs, and changing a member between player and GM.
- **Attaching a vault to a campaign** (phase 2 keeps its single vault until that is decided).
- **Admin access to other people's campaigns** (a possible later `campaign.campaign.manage-any`).
- **Invite links that expire or are single-use**, per-person invitations by email, and approving join requests.
- **Paging or searching campaigns or members** (tens of users).

## Capabilities

### New Capabilities
- `campaigns`: creating campaigns, membership (GM and players), visibility to members only, invite links and joining, renaming, removing and leaving, and the campaign screens.

### Modified Capabilities
- `access-control`: the permission catalogue gains `campaign.campaign.create`.

## Impact

- **packages/permissions:** `campaign.campaign.create` in the catalogue.
- **proto:** new package `meridian.campaign.v1` (`CampaignService`); `meridian.identity.v1` gains `GetUserProfiles` (additive, `buf breaking` passes).
- **campaign (new app):** service skeleton (config, Prisma, health, telemetry, gRPC), `campaign` / `campaign_member` tables, use cases, a `CampaignRepository` port with in-memory and Prisma adapters, and an `InviteCodeGenerator` port.
- **identity:** `GetUserProfilesUseCase` and its gRPC handler.
- **service-kit:** `CAMPAIGN_GRPC_URL` in the env catalogue.
- **gateway:** a `campaigns` module (8 routes), a `CampaignClient` gRPC adapter, `IdentityClient.getUserProfiles`, env `CAMPAIGN_GRPC_URL`.
- **api-schemas:** campaign request and response schemas; error codes `CAMPAIGN_NOT_FOUND`, `CAMPAIGN_GM_REQUIRED`, `INVITE_NOT_FOUND`, `MEMBER_NOT_FOUND`, `GM_CANNOT_LEAVE`.
- **web:** `features/campaigns` (three screens), routes, a header link, message IDs, MSW handlers.
- **e2e:** the `gm` fixture is also granted `campaign.campaign.create`; `tests/campaigns/`.
- **infra and CI:** the `campaign` database in the Postgres init, `campaign-migrate` and `campaign` in compose, the image in the CI build and push.
- **docs:** ADR-020 (new), ADR-002, ADR-019, the overview diagram, delivery phases, open question 12, `CLAUDE.md`; `docs/env.md` and `.env.example` regenerated.
- **New dependencies:** none.
