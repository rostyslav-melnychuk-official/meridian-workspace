# Design

## Context

See proposal.md for why campaigns come before sheets. What exists today:

- `identity` owns users, sessions and permission grants. `gateway` forwards `x-user-id` and `x-user-permissions`; services build an `Actor` with `actorFromMetadata` (`service-kit`) and enforce rules in their use cases (ADR-019). The gateway maps gRPC status codes to HTTP (`FAILED_PRECONDITION` → 422, `NOT_FOUND` → 404) and passes `meridian-error-code` through as the problem `code`.
- No Kafka code exists yet (there is no `packages/messaging`). This change needs none: membership never leaves `game`.
- `character` and `activity` don't exist yet. ADR-002 lists four services (`gateway`, `identity`, `character`, `activity`); this change replaces the planned `character` with `game`.
- The web app has `features/home`, `features/auth` and `features/admin`, plus the route wrappers `<RequireSession>` and `<RequirePermission>`. The UI kit already has `Panel`, `Dialog`, `Input`, `Avatar`, `Badge`, `Button`, `DropdownMenu` and `Toast`.

## Goals / Non-Goals

**Goals:**
- A `game` service built like `identity` (layers, ports, contract suites, Testcontainers, in-process e2e), with campaigns as its first module.
- Campaign membership that the next module (`characters`) reads in the same database, through the `campaigns` module's facade: one row per (campaign, user) with a `membership` of `gm` or `player`.

**Non-Goals:**
- A local copy of user names inside `game`. The gateway composes names for now (decision 5).
- Changing what the gateway caches: membership is never cached in the gateway, so a removal applies on the next request.

## Decisions

### 1. One `game` service owns everything played in a campaign

- **Data it owns:** in this change, `campaign` and `campaign_member` in the new `game` database, with its own role. Next come characters and sheet assignments, then later game features. Nothing else stores campaigns, membership or sheets.
- **Why one service:** nearly every sheet rule ("may this user see or edit this sheet?") depends on campaign membership. In one service, the check and the change share one database and one transaction: a removed player loses access at once, and sheets never depend on another service being up. The game logic is small, and the architecture already has its separate parts (`identity`, `gateway`, `activity`, `edge`).
- **Inside the service:** one module per aggregate (`campaigns` now, `characters` next), talking only through module facades (`backend-architecture`). A module can still be split into its own service later if it grows.
- **Kafka:** `game` has no events in this change. It publishes sheet events through the outbox for `activity` when sheets arrive, and takes part in bringing the vault into campaigns in phase 2.
- **Alternatives considered:** separate `campaign` and `character` services, as this change first proposed. Membership would have to travel to `character` over gRPC on every request, or as a Kafka-fed copy with a backfill and a window where a removed player could still edit. That is cost without benefit at this scale. Campaigns inside `identity` were also considered, but that would mix accounts with game structure.

### 2. Membership is a relationship, not a scoped grant

`campaign_member.membership` is `gm` or `player`. Rules check it in a domain `CampaignPolicy` (`canSee`, `canManage`), never through a permission. The only permission is `game.campaign.create`, checked once, in `CreateCampaignUseCase`.

- **Why:** this matches ADR-019's "relationships in the owning service". It also means a user's power in a campaign never depends on the gateway's 30-second permission cache.
- **Alternative considered:** ADR-019's "Later: scoped grants" (`campaign.campaign.manage` scoped to `campaign:<id>`). That would need a new metadata format and grants spread between `identity` and `game`, for what is really a fact about the campaign. The ADR is updated to say that relationships cover campaigns, and scoped grants stay a possible later step.

### 3. Non-members get 404, and the admin is no exception

Every use case except create, list mine and the invite ones loads the campaign and the actor's membership. With no membership, it raises `CampaignNotFoundError` (`NOT_FOUND`, `CAMPAIGN_NOT_FOUND`), whether or not the campaign exists. A member without GM rights gets `CampaignGmRequiredError` (`PERMISSION_DENIED`, `CAMPAIGN_GM_REQUIRED`). No permission bypasses this.

### 4. Invite code: one per campaign, random, stored as plain text, replaced on regenerate

- **Format:** 16 random bytes, base64url (22 characters). It is a column `invite_code` on `campaign` with a unique index, generated through an `InviteCodeGenerator` port (crypto adapter, plus a sequential fake for tests).
- **Plain, not hashed:** the GM has to see the link again whenever they open the campaign. A leaked code only lets someone join as a player, which the GM sees and can undo (regenerate, then remove). Codes are still treated as secrets in logs and spans: they are never logged, and the API takes them in request bodies, never in URLs (§8).
- **Lookup:** `GetInvite` and `JoinCampaign` find the campaign by code. An unknown code gives `INVITE_NOT_FOUND` (`NOT_FOUND`).
- **Alternative considered:** an `invite` table with expiry and use counts. That is out of scope, and the column can move to a table later without changing the API.

### 5. Member names: `identity.GetUserProfiles`, composed in the gateway

`GetCampaign` returns member user ids with their membership and join time. The gateway then calls the new `identity.GetUserProfiles(user_ids)` and merges in `displayName` and `avatarUrl`. `GetInvite` returns the GM's user id, which is resolved the same way.

- **`GetUserProfiles` rules:** any authenticated actor may call it (`x-user-id` is required). It returns only id, display name and avatar URL, never email or permissions. Unknown ids are left out, and the gateway shows a member without a profile as "Unknown user". It accepts at most 200 ids.
- **Why:** the BFF composing two services is the gateway's job (ADR-002). It needs no Kafka yet, and names are always current.
- **Alternative considered:** a local copy of names from `identity.user.v1`, as ADR-002 planned for `character` (now `game`). That is the better end state, but it needs the Kafka infrastructure this phase hasn't built yet. When `game` gets a consumer for `identity.user.v1`, the gateway composition can go. A third option, a name snapshot taken at join time, goes stale on rename.

### 6. Data model (`game` database, Prisma, `backend-persistence` conventions)

```
campaign         id uuid (v7) PK · name text · invite_code text UNIQUE · created_by uuid
                 · created_at timestamptz · updated_at timestamptz
campaign_member  campaign_id uuid FK → campaign ON DELETE CASCADE · user_id uuid
                 · membership text CHECK IN ('gm','player') · joined_at timestamptz
                 PK (campaign_id, user_id) · INDEX (user_id)
                 UNIQUE (campaign_id) WHERE membership = 'gm'   -- one GM, raw SQL in the migration
```

- `membership` is `text` with a check constraint, not a Postgres enum (`backend-persistence`: enums need migrations to change).
- `user_id` and `created_by` are ids from `identity`, with no foreign key across databases (ADR-007).
- **Create** writes the campaign and the GM's member row in one transaction (`TransactionRunner`).
- **Join** is `INSERT … ON CONFLICT DO NOTHING`, so a second join, or two joins at once, keeps the existing row. That is how the GM stays GM.
- **Remove** deletes one `player` row. The use case refuses `gm` rows before touching the database.
- **Names:** the domain value `CampaignName` trims the name and counts Unicode code points (1–80). The Zod schema in `api-schemas` applies the same rule, so the web form and the service agree.

### 7. gRPC: new package `meridian.game.v1`

`proto/meridian/game/v1/campaign_service.proto`, `CampaignService`. Every RPC requires `x-user-id` (`NOT_AUTHENTICATED` without it).

| RPC | Who may | Errors (`meridian-error-code`) |
|---|---|---|
| `CreateCampaign(name)` → `Campaign` | holder of `game.campaign.create` | `PERMISSION_REQUIRED`, `VALIDATION_FAILED` (`INVALID_ARGUMENT`, field `name`) |
| `ListMyCampaigns()` → `CampaignSummary[]` (by name; with `my_membership`, `member_count`) | anyone | none |
| `GetCampaign(campaign_id)` → `Campaign` with `members[]` (user id, membership, joined at); `invite_code` set only for the GM | member | `CAMPAIGN_NOT_FOUND` |
| `RenameCampaign(campaign_id, name)` → `Campaign` | GM | `CAMPAIGN_NOT_FOUND`, `CAMPAIGN_GM_REQUIRED`, `VALIDATION_FAILED` |
| `RegenerateInviteCode(campaign_id)` → `invite_code` | GM | `CAMPAIGN_NOT_FOUND`, `CAMPAIGN_GM_REQUIRED` |
| `GetInvite(code)` → campaign id, name, GM user id, `already_member` | anyone | `INVITE_NOT_FOUND` |
| `JoinCampaign(code)` → campaign id | anyone | `INVITE_NOT_FOUND` |
| `RemoveMember(campaign_id, user_id)` | GM for any player; a player for themselves | `CAMPAIGN_NOT_FOUND`, `CAMPAIGN_GM_REQUIRED`, `MEMBER_NOT_FOUND`, `GM_CANNOT_LEAVE` (`FAILED_PRECONDITION`) |

`meridian.identity.v1` gains `GetUserProfiles(user_ids) → UserProfile[]` (`id`, `display_name`, optional `avatar_url`). Both are additive: a new package and a new RPC, so `buf breaking` passes and nothing published in `v1` breaks.

### 8. REST (gateway `campaigns` module; Zod in `api-schemas/src/campaigns.ts`)

| Route | gRPC | Notes |
|---|---|---|
| `GET /api/campaigns` | `ListMyCampaigns` | `{ campaigns: CampaignSummary[] }` |
| `POST /api/campaigns` | `CreateCampaign` | 201; `@RequirePermission('game.campaign.create')` as an early refusal only |
| `GET /api/campaigns/{campaignId}` | `GetCampaign` + `GetUserProfiles` | `members[]` with `displayName`, `avatarUrl?`; `inviteCode?` |
| `PATCH /api/campaigns/{campaignId}` | `RenameCampaign` | `{ name }` |
| `POST /api/campaigns/{campaignId}/invite-code` | `RegenerateInviteCode` | `{ inviteCode }` |
| `DELETE /api/campaigns/{campaignId}/members/{userId}` | `RemoveMember` | 204; leaving is the same route with your own id |
| `POST /api/invites/preview` `{ code }` | `GetInvite` + `GetUserProfiles` | `{ campaignId, campaignName, gmDisplayName, alreadyMember }` |
| `POST /api/invites/join` `{ code }` | `JoinCampaign` | `{ campaignId }` |

- **Invite codes never appear in an API URL.** Request logs and traces (the edge span, the gateway span and pino's request log) keep the path, so the code goes in a POST body instead. The browser page `/join/<code>` is served by `edge` without logging or tracing, and request logs redact the headers that can still carry it: `Referer` on the page's API calls, and `Location` on the sign-in callback that returns to `/join/<code>`. Preview is a POST for that reason, not because it changes anything.
- State-changing routes are Origin-checked, as the gateway does for every route.
- New error codes in `api-schemas`: `CAMPAIGN_NOT_FOUND`, `CAMPAIGN_GM_REQUIRED`, `INVITE_NOT_FOUND`, `MEMBER_NOT_FOUND`, `GM_CANNOT_LEAVE`.
- The response carries the invite code only; the web app builds the full link from `window.location.origin`.
- Gateway env: `GAME_GRPC_URL` (added to the `service-kit` catalogue), with the same timeouts as the identity client.

### 9. Who enforces what

| Rule | Enforced by |
|---|---|
| `game.campaign.create` to create | `game` (`CreateCampaignUseCase`); the gateway's `@RequirePermission` is only a shortcut |
| Member to see a campaign; GM to rename, regenerate and remove; player only removes themselves; GM can't leave | `game` (`CampaignPolicy`, in the use cases) |
| Profiles readable by any signed-in user, without email | `identity` (`GetUserProfilesUseCase`) |
| Hiding "New campaign" and the GM-only actions | `web`, for display only; it decides nothing |

### 10. Web: `features/campaigns`

| Route | Screen | At the table on a phone |
|---|---|---|
| `/campaigns` | Campaigns: a list of `Panel` cards (name, "GM" / "Player" badge, member count); "New campaign" opens a `Dialog` with a name form | yes |
| `/campaigns/:campaignId` | Campaign: name, GM, players (avatar and name); for the GM: an invite link panel (copy, regenerate with confirmation), rename (dialog form), and remove per player (confirmation); for a player: "Leave campaign" (confirmation) | yes |
| `/join/:code` | Join: campaign name, GM, "Join campaign"; if you're already a member, "Open campaign"; an unknown code shows "This invite link doesn't work" | yes, since links are opened on phones |

- All three routes go under `<RequireSession>`, which already sends a signed-out user to sign in with `returnTo`.
- The header gets a "Campaigns" link for signed-in users.
- The forms follow `frontend-forms`, using the name schema from `api-schemas`.
- No new UI kit component is expected. If the invite link needs a copy-field look, it is built from `Input` and `Button` in feature UI. If it turns out to be reusable, it becomes a kit component with stories.

### 11. Skills that apply

- **Backend:** `backend-architecture`, `backend-persistence`, `backend-grpc-endpoint`, `backend-gateway-endpoint`, `backend-infra-adapter` (new service config, `InviteCodeGenerator`, `GAME_GRPC_URL`), `backend-testing`. Not `backend-events`.
- **Frontend:** `frontend-architecture`, `frontend-data`, `frontend-forms`, `frontend-ui-kit` (layout and tokens only), `frontend-testing`.
- **System tests:** `e2e-testing`.

### 12. ADR changes

- **New ADR-020, "Game service: campaigns, membership as a relationship, invite links":** decisions 1 to 5 and the business terms (player, GM and admin are permission sets and relationships, not roles).
- **ADR-002:** replace the `character` row with `game` (owns campaigns, membership and, next, character sheets and assignments; exposes `meridian.game.v1`; publishes sheet events for `activity` later; consumes nothing yet). `activity` will consume `game`'s sheet events instead of `character.sheet.v1`. `identity` exposes `GetUserProfiles`. Update the overview diagram (the `character` box and database become `game`) and the delivery-phases table.
- **ADR-019:** in "Later: scoped grants", note that campaigns use relationships (ADR-020) and scoped grants stay a later option. Add `game.campaign.create` to the examples.
- **Open question 12:** resolved by ADR-020 (campaigns come first; vault attachment is still open, for phase 2).
- **`CLAUDE.md`:** the layout gains `apps/game`; the Phases section says character management happens inside campaigns.

## Risks / Trade-offs

- **[Two gRPC calls for each campaign page]** → Both are single indexed reads, on the same network as the gateway. The gateway calls them one after the other, because profiles need the ids, and the identity call is skipped when there are no ids to look up. This is acceptable at tens of users.
- **[A leaked invite link lets a stranger join as a player]** → The GM sees every member, can regenerate the link and remove the stranger. Players see only the campaign (sheets come later, behind their own rules). Codes are never logged.
- **[One service grows with every game feature]** → One module per aggregate, joined only through facades, with each module's tests on their own. If a module grows big enough to need its own deploys, it can be split out along that line.
- **[`activity` and phase 2 will need membership]** → They get it from `game` when they arrive, through events or gRPC. That is decided in their own changes; nothing outside `game` needs membership now.
- **[A fifth service adds compose, CI and migration wiring]** → This is the learning goal (ADR-000). The wiring copies `identity`'s, and the e2e stack proves it.
- **[Profiles readable by any signed-in user]** → Only display name and avatar, which other players already see at the table. Email stays private.

## Migration Plan

1. Deploy order: the new `game` database and role (Postgres init on new installs; on the existing NAS, create them once by hand, as documented in `docs/`). Then `game-migrate`, `game`, then `identity` (new RPC and permission), then `gateway`, then `edge`.
2. On `identity` startup, admin setup gives the `ADMIN_EMAIL` user `game.campaign.create`.
3. **Rollback:** redeploy the previous `gateway` and `edge` images. The `game` service and database can stay; nothing else reads them. The extra grant is harmless to older code, which drops unknown names.

## Open Questions

- Whether the Campaigns screen should replace the current home page (the "signal check") for signed-in users. This can be decided during implementation without changing the specs.
