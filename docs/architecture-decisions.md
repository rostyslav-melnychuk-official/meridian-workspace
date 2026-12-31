# Architecture Decisions — NEW HEROES: MERIDIAN

Technical decisions for the Meridian web app: player character sheets, the lore wiki, session recaps (issues), and the Hero Registry.
Each decision has a status, the decision itself, why it was made, and what follows from it.
Product scope is in `CLAUDE.md`. Feature behavior is in `openspec/`.

Status values: **Accepted** (build on it) · **Proposed** (default, still to be confirmed) · **Open** (undecided, see the last section).

---

## Delivery phases

| Phase | Scope | Services |
|---|---|---|
| **1 — Character management** | Google login, permissions, character sheets, GM assigns sheets to players, change history, live sheet updates for the GM at the table | `gateway`, `identity`, `game`, `activity`, `web` |
| **2 — Lore** | Vault ingestion from LiveSync, Quartz wiki at `/wiki`, Hero Registry, session recaps, linking sheets to PC notes | `vault-ingest`, `lore`, `wiki-builder`, `livesync-bridge` |

Phase 1 is designed and built first. Phase 2 decisions are recorded here so phase 1 doesn't block them, but they are **Proposed** until phase 2 starts.

---

## Overview (phase 1)

```
                          Internet
                             │
                    Cloudflare (DNS, TLS)
                             │  Cloudflare Tunnel (no open ports)
┌────────────────────────────┼──────────── TrueNAS (Docker Compose) ──────────────────┐
│                       cloudflared                                                    │
│                            │                                                         │
│                     edge (Caddy)  ── /  → web static files                           │
│                            │ /api                                                    │
│                     gateway (NestJS, REST + SSE, sessions cookie)                    │
│                 gRPC │            │ gRPC              │ gRPC (server stream)         │
│                 ┌────▼────┐  ┌────▼──────┐   ┌────────▼───┐                          │
│                 │identity │  │   game    │   │  activity  │                          │
│                 └──┬───┬──┘  └──┬─────┬──┘   └──▲─────┬───┘                          │
│                    │   │outbox  │     │outbox   │     │                              │
│                    │   ▼        │     ▼         │     │                              │
│                    │  ┌─────────┴─────────────────────┐│                             │
│                    │  │  Kafka (KRaft, single broker)  ││   identity.user.v1         │
│                    │  │                                ├┘   game.sheet.v1            │
│                    │  └────────────────────────────────┘                            │
│                    ▼            ▼                     ▼                              │
│                 postgres: db identity · db game · db activity                        │
│                                                                                      │
│   otel-collector ◀── OTLP traces / logs / metrics from all services                  │
│        └─▶ Tempo (traces) · Loki (logs) · Prometheus (metrics) ─▶ Grafana (LAN only) │
│   kafka-ui (LAN only)                                                                │
└──────────────────────────────────────────────────────────────────────────────────────┘

GitHub Actions ──build──▶ GHCR images ──pull──▶ TrueNAS
```

---

## ADR-000 — Microservices are a deliberate learning choice
**Status:** Accepted

**Context.** Meridian has a handful of users. A single NestJS app with Postgres would fully meet its needs. The project is also a training ground: the goal is hands-on experience with service boundaries, gRPC, Protobuf contracts, event streaming with Kafka, observability, and running it all (DevOps).

**Decision.** Build Meridian as a small set of microservices on purpose, and accept the overhead. Keep that overhead under control:

- Few services, each with a clear owner of its data (4 in phase 1, not one per table).
- Every pattern used must have a real job in the product (see ADR-005 for where Kafka actually earns its place).
- Shared plumbing (config, logging, tracing, health, Kafka helpers) lives in packages, so each service stays small.

**Consequences.** More moving parts to run on the NAS (Kafka, several Node processes, an observability stack). Local development needs Docker. Debugging needs distributed tracing from day one (ADR-010), not as an afterthought.

---

## ADR-001 — Monorepo with pnpm workspaces and Turborepo
**Status:** Accepted

**Decision.** One repository, TypeScript everywhere, pnpm workspaces with Turborepo for cached `build` / `lint` / `test` / `typecheck` pipelines. Every service is a separate deployable app.

```
apps/
  web/            React SPA (Vite)
  gateway/        NestJS: REST + OpenAPI + SSE for the browser, sessions cookie, gRPC client
  identity/       NestJS gRPC server: Google login, users, permissions, sessions
  game/           NestJS gRPC server: campaigns, members, sheets, assignments; publishes events via outbox
  activity/       NestJS: Kafka consumer; change history; live stream over gRPC
  e2e/            Playwright system tests against the full compose stack (ADR-017)
  # phase 2
  vault-ingest/   watches the vault, applies visibility, publishes notes to Kafka
  lore/           Kafka consumer + gRPC server: entities, Registry, recaps
  wiki-builder/   Kafka consumer: export tree + Quartz build
proto/            .proto files (buf.yaml, buf.gen.yaml): the single source of contracts
packages/
  contracts/      TypeScript generated from proto/ (never edited by hand)
  api-schemas/    Zod schemas for the gateway REST API, shared with web
  ui/             @meridian/ui: the comic-book UI kit (shadcn/ui, Tailwind tokens) with Storybook
  service-kit/    Nest bootstrap: env catalogue and typed config, pino logging, OpenTelemetry, health, graceful shutdown
  messaging/      Kafka producer/consumer wrappers, outbox relay, idempotency, DLQ
  permissions/    permission catalogue: names, descriptions, owning domain (ADR-019)
  vault/          (phase 2) vault parsing: frontmatter, wikilinks, embeds, isPublished()
  config/         shared tsconfig / eslint / prettier presets
openspec/         specs and changes (spec-driven development)
infra/
  compose/        compose.yml, compose.dev.yml, Caddyfile, .env.example (generated, ADR-014)
  observability/  collector, Loki, Tempo, Prometheus configs; Grafana datasources, dashboards, alerts (ADR-010)
  k8s/            (later) Helm charts, see ADR-013
```

**Toolchain** (versions in `pnpm-workspace.yaml`):
- **Node 24 LTS** (`.nvmrc`, `engines`) and **pnpm 12** (`packageManager`). Shared tool versions are a pnpm `catalog:`, so every package uses the same TypeScript, ESLint and Vitest. Dependency install scripts are off unless listed in `allowBuilds`.
- **ESM everywhere** (`"type": "module"`, `module: nodenext`). NestJS 12 ships only ESM.
- **TypeScript 6.0**, not 7. TypeScript 7 (the native compiler) is out, but typescript-eslint supports only `<6.1`, and type-aware lint matters more than compile speed at this size. Move to 7 when typescript-eslint supports it.
- **ESLint 10** flat config with type-aware `typescript-eslint` (`strictTypeChecked`) and **Prettier** for formatting. Presets live in `packages/config`, and each package has its own `eslint.config.js` so Turbo can cache lint per package.
- **Vitest** for every TypeScript test. Nest DI needs decorator metadata, which Vite's own transform (oxc) emits when the shared preset turns it on, so tests need no SWC.
- **Internal packages:** backend packages (`contracts`, `service-kit`, `messaging`, `api-schemas`) are compiled with `tsc` to `dist/`, because Node runs them. `packages/ui` is the exception: it exports TypeScript source, which Vite compiles (`frontend-ui-kit`).

**Why.** One lockfile and one toolchain for many services. Contracts in `proto/` are shared by every service without publishing packages. Turborepo only rebuilds and retests what a change affects.

**Consequences.** Every Node service builds from one Dockerfile at the repo root, `infra/docker/node-service.Dockerfile` (`--build-arg APP=<service>`): `turbo prune @meridian/<app> --docker` keeps only the packages the service needs, then `pnpm deploy --prod` copies the app with its production dependencies into a slim `node:24` runtime stage that runs as `node`. Workspace packages a service depends on list `"files": ["dist"]`, which is what `pnpm deploy` copies.

---

## ADR-002 — Service boundaries (phase 1)
**Status:** Accepted

| Service | Owns | Exposes | Publishes | Consumes |
|---|---|---|---|---|
| `gateway` | nothing (stateless) | REST `/api/*` + OpenAPI, SSE `/api/live/*` | — | — |
| `identity` | users, sessions, permission grants | gRPC `IdentityService` (incl. `GetUserProfiles` for names) | `identity.user.v1` | — |
| `game` | campaigns and their members (GM, players), invite codes; next: character sheets, assignments, later game features | gRPC `meridian.game.v1` (`CampaignService`; `CharacterService` next) | `game.sheet.v1` (with sheets) | — (later `identity.user.v1`, the vault in phase 2) |
| `activity` | change history (audit log) | gRPC `ActivityService` (incl. server streaming) | — | `game.sheet.v1`, `identity.user.v1` |

- **`gateway`** is a backend-for-frontend. It is the only service the browser reaches. It turns REST calls into gRPC calls, handles the session cookie, and holds no data.
- **`identity`** does the Google OAuth exchange, creates users on first login, keeps permission grants and gives the `ADMIN_EMAIL` user every permission (ADR-019), and creates and validates sessions.
- **`game`** owns everything played in a campaign (ADR-020): the campaign, its GM and players, and (next) every character sheet in it: stats, abilities, notes, which player it is assigned to. It enforces membership ("only members see a campaign") and the sheet rules that depend on it ("a player edits the sheets assigned to them; the campaign's GM edits any sheet in it"). One module per aggregate (`campaigns`, `characters`), joined only through facades. It replaces the earlier `character` service: sheet rules need membership in the same transaction.
- **`activity`** builds a read model from events: who changed what on which sheet and when. It also pushes changes live to the GM's table view.

**Why these boundaries.** Each service owns one clear piece of data and changes for its own reasons. Campaigns and sheets share one service because they share a consistency boundary (ADR-020). `activity` is a pure consumer, which makes it the natural place to learn event-driven projections without risking the core data.

---

## ADR-003 — Backend: NestJS (TypeScript) for every service
**Status:** Accepted

**Decision.** All backend services are NestJS on Node.js 24 LTS.

- `identity`, `game`, `activity` run as **gRPC servers** via `@nestjs/microservices` (`Transport.GRPC`). `identity` also serves two plain HTTP routes for the OAuth redirect and callback (proxied by the gateway).
- `gateway` runs an HTTP server (Express adapter) with `@nestjs/swagger` for OpenAPI and gRPC clients for the other services.
- Request validation: Zod schemas with `nestjs-zod` at the gateway (validation pipe and OpenAPI generation from the same schema). REST request/response schemas live in a shared Zod package, `packages/api-schemas`, which the web app reuses for forms. gRPC services validate again at their boundary (never trust the caller).
- Inside each service, code follows the layered (ports and adapters) structure described in the `backend-architecture` skill: domain → application (use cases, ports) ← infrastructure (Prisma, gRPC clients, Kafka) and presentation (gRPC controllers, Kafka consumers, REST controllers in the gateway).
- Shared bootstrap from `packages/service-kit`: validated env config (fail fast), `nestjs-pino` JSON logs, OpenTelemetry, health endpoints, graceful shutdown on `SIGTERM`.
- Each service exposes `GET /healthz` (liveness) and `GET /readyz` (readiness: DB reachable, Kafka connected) on its HTTP port (`HTTP_PORT`), including the gRPC-only services: every service is a Nest HTTP app, with the gRPC server attached as a connected microservice. `/readyz` returns 503 as soon as shutdown starts.

**Why.** Same framework everywhere means the differences between services are about their domain, not their tooling. Nest supports gRPC, guards, interceptors, and DI out of the box.

---

## ADR-004 — Synchronous calls: gRPC with Protobuf, managed by Buf
**Status:** Accepted

**Decision.**
- All `.proto` files live in `proto/`, versioned by package: `meridian.identity.v1`, `meridian.game.v1`, `meridian.activity.v1`, and `meridian.events.v1` for Kafka event payloads.
- **Buf** manages them: `buf lint` (style rules) and `buf breaking --against main` (no breaking changes) run in CI.
- Code generation with `buf generate` + `ts-proto` (`nestJs=true`) into `packages/contracts`. Generated code is not committed; Turborepo runs generation before builds. Nest's gRPC transport loads `.proto` files at runtime, so `packages/contracts` also ships a copy of `proto/` and exports `protoFile()` / `protoRoot` to find it.
- Generated proto types are transport types. Domain code never imports them: gRPC controllers (presentation) and event publishers (infrastructure) map between proto messages and domain types.
- gRPC is used for **requests that need an answer now**: the gateway reading or updating a sheet, validating a session, fetching history.
- Every call has a deadline (default 2 s). Errors use gRPC status codes (`NOT_FOUND`, `PERMISSION_DENIED`, `INVALID_ARGUMENT`), which the gateway maps to HTTP status codes in one place.
- Caller identity travels in gRPC metadata (`x-user-id`, `x-user-permissions`, ADR-019) set by the gateway after it validates the session. Services enforce authorization on their own data.
- Internal gRPC is plaintext on the private Docker network in phase 1. mTLS is a later step (a natural fit with a service mesh on Kubernetes).

**Why.** Protobuf gives one typed contract for both gRPC and Kafka, and Buf makes breaking-change discipline automatic, which is the main thing that keeps microservices independently deployable.

---

## ADR-005 — Asynchronous events: Kafka
**Status:** Accepted

### Where Kafka is used, and where it is not

Kafka is for **facts that already happened** that other services react to in their own time. It is not for asking questions.

| Use | Phase | Why Kafka fits |
|---|---|---|
| **Sheet change history.** `game` publishes `SheetCreated`, `SheetUpdated` (changed fields with old and new values), `SheetAssigned`, `SheetArchived`. `activity` stores them as an audit log: "Player X changed Strength 3→4 during Issue 12". | 1 | `game` doesn't know or care who listens. History can be rebuilt by replaying the topic. |
| **Live table view.** The GM's screen shows players' sheet changes as they happen. `activity` consumes the events and streams them to the gateway, which pushes them to the browser over SSE. | 1 | Fan-out of the same events to a second job, with no extra work in `game`. |
| **Copy of player data.** `identity` publishes `UserRegistered`, `UserUpdated`, `UserPermissionsChanged`. `game` keeps a local copy of player names, so listing sheets doesn't call `identity` once per row. Until then the gateway asks `identity.GetUserProfiles` (ADR-020). | 1 (later) | Classic way to avoid chatty service-to-service calls and a hard runtime dependency. |
| **Vault content stream.** `vault-ingest` publishes each published note to a **compacted** topic keyed by note id. `lore` (database), `wiki-builder` (Quartz) and later a search indexer each consume it independently. Deleted or newly hidden notes become tombstones. | 2 | Several independent consumers of one change feed. Compaction keeps the latest version of every note, so a new consumer can rebuild the whole vault state by reading from the beginning. |
| **Registry movement.** `lore` publishes `RankChanged` when `rank` / `rank_prev` change, for "Hero moved to #2" notifications or a Discord webhook. | 2 (optional) | A new reaction to an existing fact, added without changing the publisher. |

**Not Kafka:** logging in, checking a session, loading or saving a sheet, permission checks. Those need an immediate answer and go over gRPC (ADR-004).

Honest note: at this scale Postgres `LISTEN/NOTIFY` would cover all of the above. Kafka is chosen to practise partitions, consumer groups, delivery guarantees, replay, and compaction on a real workload.

### How it is set up

- **Broker:** Apache Kafka 4.x (`apache/kafka` image) in **KRaft mode** (no ZooKeeper), single node, replication factor 1. Heap capped (about 512 MB) to suit the NAS.
- **Topics** (created by a one-shot `kafka-init` service, declared in `infra/compose/topics.yaml`):

| Topic | Key | Partitions | Retention | Producer |
|---|---|---|---|---|
| `identity.user.v1` | user id | 3 | forever | `identity` |
| `game.sheet.v1` | sheet id | 3 | forever | `game` |
| `lore.note.v1` | note id | 3 | compacted | `vault-ingest` (phase 2) |
| `<consumer>.dlq` | original key | 1 | 30 days | any consumer |

  Keying by entity id keeps all events for one sheet (or user) in order on one partition. Domain topics are kept forever because the volume is tiny and replay is a feature.
- **Payloads:** Protobuf messages from `proto/meridian/events/v1`. Every event carries `event_id` (UUID), `occurred_at`, `aggregate_id`, and `aggregate_version`. Event type, content type and trace context (`traceparent`) go in Kafka headers. Compatibility is enforced by `buf breaking` in CI. A schema registry (Apicurio or Confluent) is optional later.
- **Reliable publishing: transactional outbox.** A service never writes to its database and then to Kafka as two separate steps. It writes the change and an `outbox` row in one Postgres transaction. A relay inside the service (from `packages/messaging`) reads unsent outbox rows, publishes them, and marks them sent. This gives at-least-once delivery without losing events if the process crashes between the two writes.
- **Consuming: idempotent handlers.** Each consumer records processed `event_id`s in its own database, in the same transaction as the effect, so redelivered events are skipped. Consumer groups are named after the service (`activity`, `game`).
- **Failures:** a handler retries with backoff, then sends the message to `<consumer>.dlq` with the error in headers, and moves on. DLQ size is a dashboard metric.
- **Client library:** `@confluentinc/kafka-javascript` (maintained, librdkafka-based, KafkaJS-compatible API), wrapped by `packages/messaging`. Nest's built-in Kafka transport is not used, because it depends on the unmaintained KafkaJS and hides the outbox and idempotency patterns that are the point of the exercise.
- **Tooling:** `kafbat/kafka-ui` for browsing topics and consumer lag, reachable on the LAN only, never through the tunnel.

---

## ADR-006 — Frontend: React SPA built with Vite, talking to a REST gateway
**Status:** Accepted

**Decision.** `apps/web` is a React + TypeScript SPA built with Vite and served as static files by `edge`.

- Talks only to `gateway`, over REST/JSON at `/api`. The browser never speaks gRPC.
- Routing: React Router (library / data mode). Server state: TanStack Query.
- API contracts: the web app imports the gateway's Zod schemas and inferred types from `packages/api-schemas`. The gateway also publishes an OpenAPI spec generated from the same schemas, for documentation and tooling. Contracts chain: `proto/` → services → gateway (maps proto ↔ Zod schemas) → web.
- Live updates: `EventSource` on `/api/live/...` (SSE). SSE works through Cloudflare Tunnel and reconnects on its own.
- Mobile-first. Phone at the table and desktop are both primary targets.
- UI in Ukrainian and English through `react-intl` message IDs: one catalogue per language (`en.json`, `uk.json`), both bundled, so switching is instant. A new text ships in both; the typecheck and `catalogues.test.ts` enforce it.
  - The language follows the browser until the user picks one with the header switch. The choice is stored per device (`localStorage`), not on the account: nothing outside the browser produces text.
  - The backend stays language-neutral: services and the gateway return stable codes and data, and the web app has the sentences (including permission descriptions).
  - Vault and player content is never translated. It is shown as written, with `lang` set by its script (`uk` for Cyrillic, `en` for Latin).
- UI kit: a separate workspace package, `packages/ui` (`@meridian/ui`): shadcn/ui on Radix with Tailwind v4 design tokens, themed as a punk-zine comic that matches the campaign's paper character sheet (black spattered page, torn paper panels, red/blue/mustard accents, brush display type, label tags, halftone). Fonts must cover Ukrainian Cyrillic and are self-hosted: Sofia Sans Extra Condensed (display), Rubik (body) and Caveat (hand), from `@fontsource-variable` packages, each checked for `ґ є і ї ʼ`. No condensed brush typeface covers Ukrainian, so the brush look comes from brush-stroke shapes behind the display type.
  - **Storybook** in `packages/ui` is the workbench and the documentation of the kit: every component has stories for its variants and states, and the tokens have a docs page.
  - The kit knows nothing about the app: no `react-intl`, no React Hook Form, no data fetching, no Meridian domain words. Texts come in as plain strings (the app translates first). Form components bound to React Hook Form stay in `apps/web/src/shared/form`.
  - It is a **just-in-time package**: it exports TypeScript source, with no build step of its own. Vite in `apps/web` and Storybook compile it. The web app's CSS imports the kit's theme and adds an `@source` for the package, so Tailwind finds the classes it uses.
- Code structure: layered (api → hook → container → props-only UI) described in the `frontend-architecture` skill and the other `frontend-*` skills. The `webApp()` ESLint preset in `packages/config` enforces the layer imports.
- Development: `pnpm --filter @meridian/web dev` proxies `/api` to `edge` (http://localhost:8080); `dev:mock` answers `/api` from MSW handlers (MSW's Vite plugin, mock mode only, never in a build).
- Tests: see ADR-017.

**Why.** A REST gateway is the standard backend-for-frontend pattern: the browser gets a simple, cache-friendly API, and internal contracts can change behind it. A separate UI package with Storybook keeps the comic-book design in one place, lets components be built and reviewed without running the app, and gives a natural target for visual regression tests (ADR-017).

---

## ADR-007 — Data: PostgreSQL, one database per service, Prisma
**Status:** Accepted

**Decision.**
- One Postgres 18 container. Each service has **its own database and its own role** (`identity`, `game`, `activity`, later `lore`). A service's role can't connect to another service's database.
- Each service has its own Prisma schema and migrations in its app folder. A one-shot `<service>-migrate` compose service runs `prisma migrate deploy` before that service starts.
- **Prisma 7:** the `prisma-client` generator writes the client into the service (`src/generated/prisma`, not committed) and the service connects through the `@prisma/adapter-pg` driver adapter, so queries are plain node-postgres calls that the OpenTelemetry pg instrumentation traces. The CLI reads its database URL from `prisma.config.ts`; the running service gets it from its typed env.
- **Roles:** a one-shot `db-init` compose service (`infra/compose/postgres/db-init.sh`, run with the `postgres` image) runs on every `compose up`, after Postgres is healthy and before the `<service>-migrate` jobs. It creates each service's role and database if missing (`MERIDIAN_DATABASES`, `<SERVICE>_DB_PASSWORD`) and sets the role's password, so it is safe to repeat: an empty volume, a new service or a rotated password needs no manual step, and pull → redeploy is the whole upgrade. It never drops anything. Every role owns its database, and `CONNECT` is revoked from `PUBLIC` on every database, so a role can't open another service's database. Prisma can't do this part: it manages tables inside a database, not roles. (Before 2026-12-22 a Postgres init script did it only on an empty volume, and a new service on an existing volume needed manual SQL.)
- Prisma is used only in infrastructure (repository adapters). Prisma models never leave the adapter; it maps them to domain objects.
- Transactions: use cases call a `TransactionRunner` port. Its adapter uses `@nestjs-cls/transactional` with the Prisma adapter, so repositories and the outbox join the open transaction through AsyncLocalStorage without passing a client around.
- No cross-database joins. A service gets other services' data by gRPC call or by keeping a local copy from events (ADR-005).
- Every service database that publishes has an `outbox` table. Every service database that consumes has a `processed_event` table.

| Database | Main tables (indicative) |
|---|---|
| `identity` | `User`, `Session`, `outbox` |
| `game` | `Campaign`, `CampaignMember` (ADR-020); `Sheet` (character sheets with their assignee, `add-character-sheets`), `PowerReserveChange` (every power reserve change with its reason, `sheet-layout`, ADR-020); next `outbox`; later `PlayerCopy`, `processed_event` |
| `activity` | `SheetChange`, `processed_event` |
| `lore` (phase 2) | `Entity`, `Issue`, `EntityLink` (rebuildable from `lore.note.v1`) |

**Why.** Database per service is the rule that keeps services independent. Sharing one Postgres container keeps it cheap to run on the NAS, and it can be split later without code changes.

**Consequences.** Only `identity` and `game` hold data that can't be rebuilt. `activity` can be rebuilt by replaying `game.sheet.v1`. `lore` can be rebuilt from the compacted vault topic.

---

## ADR-008 — Authentication and authorization
**Status:** Accepted (authorization: replaced by ADR-019)

**Decision.**
- Sign-in with Google (OpenID Connect, scopes `openid email profile`). Registration is open: anyone whose Google email is verified gets an account on first sign-in, keyed by Google's subject id, so an email change at Google keeps the account.
- The browser goes to `/api/auth/google`; the gateway owns the redirects and cookies, and `identity` owns the OAuth exchange over gRPC (`StartSignIn`, `CompleteSignIn`). `identity` uses `openid-client` (discovery, PKCE, code exchange, ID token validation) and exposes no public HTTP routes. ~~The gateway proxies the redirect and callback routes to `identity`'s HTTP port, with `passport-google-oauth20`.~~ Changed in `add-google-sign-in`: every gateway → service call stays gRPC, the whole flow is one trace, and Passport would have forced cookies through the proxy.
- Login CSRF: the sign-in `state` is bound to the browser in a short-lived `meridian_sign_in` cookie, and an attempt is used once and expires after 10 minutes.
- Callback: `https://<domain>/api/auth/google/callback` in production, `http://localhost:8080/api/auth/google/callback` in development. Outside production a fake provider signs in test users without Google (`OAUTH_PROVIDER=fake`, refused when `NODE_ENV=production`).
- On success `identity` creates a server-side session and the gateway sets its opaque token in an `httpOnly`, `Secure`, `SameSite=Lax` cookie (`meridian_session`). No JWTs in the browser. Only `sha256(token)` is stored, so a database dump can't be replayed; sessions slide to 30 days after the last use (written at most once an hour).
- On each request the gateway calls `identity.ValidateSession` (cached in memory for about 30 s, keyed by the token's hash) and forwards `x-user-id` / `x-user-permissions` as gRPC metadata (ADR-019).
- Same origin for the SPA and the API, so no CORS. CSRF: `SameSite=Lax` plus an `Origin` check on state-changing requests at the gateway.
- ~~Roles: `gm` (emails in `GM_EMAILS`) and `player`.~~ Replaced by ADR-019: namespaced permissions granted in the app, the admin from `ADMIN_EMAIL`. A player still edits the sheets assigned to them, and a campaign's GM edits every sheet in it: both are relationships, with no permission (ADR-020). `game` enforces them, not the gateway.

**Why.** Sessions are easy to revoke. Checking ownership in the service that owns the data means a bug in the gateway can't grant edit rights.

**Consequences.** Logging in is never needed to read lore, recaps, or the Registry (phase 2).

---

## ADR-009 — Runtime: Docker Compose on TrueNAS SCALE
**Status:** Accepted

**Decision.** Phase 1 runs as one Docker Compose project, deployed on TrueNAS SCALE as a Custom App.

| Service | Image | Notes |
|---|---|---|
| `cloudflared` | `cloudflare/cloudflared` | Tunnel to `edge`. No host ports. |
| `edge` | `ghcr.io/<owner>/meridian-edge` (Caddy + web build) | Serves the SPA, proxies `/api` → `gateway`. Security headers. |
| `gateway` | `ghcr.io/<owner>/meridian-gateway` | |
| `identity` | `ghcr.io/<owner>/meridian-identity` | |
| `game` | `ghcr.io/<owner>/meridian-game` | |
| `activity` | `ghcr.io/<owner>/meridian-activity` | |
| `*-migrate` | same image as the service | One-shot `prisma migrate deploy` |
| `postgres` | `postgres:18` | One database per service. Init script creates databases and roles. |
| `kafka` | `apache/kafka:4.x` | KRaft, single node |
| `kafka-init` | same | One-shot topic creation |
| `kafka-ui` | `kafbat/kafka-ui` | LAN only, compose profile `tools` |
| `otel-collector` | `otel/opentelemetry-collector-contrib` | Receives OTLP from every service, routes to the backends below (ADR-010) |
| `tempo` | `grafana/tempo` | Traces |
| `loki` | `grafana/loki` | Logs |
| `prometheus` | `prom/prometheus` | Metrics |
| `grafana` | `grafana/grafana` | UI, dashboards, alerts. **LAN only** (a host port on the NAS, never behind the tunnel). |

- **Production as deployed (2026-12-22, `infra/compose/compose.yml`, runbook `docs/runbooks/deploy.md`).** The table is the target shape; the NAS runs only what has a job today:
  - `postgres`, `db-init`, the `*-migrate` jobs, `identity`, `game`, `gateway`, `edge`. Kafka and `kafka-init` join with the first event (no service uses Kafka yet), the observability stack with #6 (until then `OTEL_SDK_DISABLED=true`, and Caddy's tracing exports nothing).
  - No `cloudflared` in our compose: the NAS already runs a tunnel and Traefik for its other apps (ADR-011). `edge` publishes host port **28080**; LAN-only tools get the same 28xxx block (Grafana 28030, kafka-ui 28081). The block is below Linux's ephemeral range and clear of the 30000s that TrueNAS catalog apps take.
  - The TrueNAS Custom App is only an `include:` of `/mnt/apps/meridian/compose.yml` with `env_file: /mnt/apps/meridian/meridian.env`, so the compose file stays the one in the repo and secrets stay in one root-only file (ADR-014).
  - Data on datasets: `apps/meridian` (compose file, `db-init.sh`, `meridian.env`) and `apps/meridian/pgdata`.
  - Limits sized for an idle app with four players, on a NAS with no spare RAM: Postgres 512 MB, each Node service 384 MB, `edge` 128 MB; measured idle use is about 380 MB in total. Container logs are capped (json-file, 3 × 10 MB).
- **Networks:** `public` (cloudflared ↔ edge ↔ gateway), `internal` (gateway, services, postgres, kafka) and `observability` (services → collector → backends → Grafana). Services are not reachable from `edge` directly.
- **Startup order** via healthchecks and `depends_on: condition: service_healthy` / `service_completed_successfully`: `postgres`, `kafka` → `*-migrate`, `kafka-init` → services → `gateway` → `edge` → `cloudflared`.
- **Volumes (TrueNAS datasets):** `pgdata`, `kafka-data`, `tempo-data`, `loki-data`, `prometheus-data`, `grafana-data`. Phase 2 adds `vault`, `wiki-site`, `media`.
- **Resource limits** (`mem_limit`, `cpus`) on every service, so Kafka, the observability stack or a runaway Node process can't starve the NAS.
- **Local development:** `infra/compose/compose.dev.yml` runs Postgres, Kafka, kafka-ui and `grafana/otel-lgtm` (Grafana, Tempo, Loki, Prometheus and a collector in one container, fine for development, not for production). Services run with hot reload on the host, or all in Docker with `--profile full`. `--profile observability` runs the production observability stack locally instead, for work on collector configs, dashboards and alerts.
  - Profiles: none (infrastructure and otel-lgtm), `full` (plus every service, `*-migrate` jobs and `edge`, built from the checkout), `e2e` (the same services, what `apps/e2e` and CI run against; later it also selects the fake OAuth provider), `tools` (kafka-ui). `pnpm stack …` wraps `docker compose -f infra/compose/compose.dev.yml …`.
  - It uses fixed development credentials, written in the file. Production (`compose.yml`) reads every secret as `${VAR}` from the TrueNAS app env.
  - Host ports (edge 8080, Grafana 3001, Postgres 5432, Kafka 9094, kafka-ui 8081) can be overridden in `infra/compose/.env`, for machines where another project holds them.
  - `edge` is built from `infra/docker/edge.Dockerfile`: the web app's Vite build in `/srv` plus `infra/compose/Caddyfile`, non-root. Caddy serves `/assets/*` as immutable (a missing bundle is a 404), every other non-API path as the file or `index.html` (`no-cache`), and sends security headers on every response (CSP on the app's documents: same origin only, inline styles allowed for the toast library, fonts as files). It starts each request's trace (`tracing` directive), so one trace covers edge → gateway → services → Postgres.

---

## ADR-010 — Observability: OpenTelemetry and Grafana
**Status:** Accepted

Observability runs in **production too**, not only locally. It is reachable on the LAN only: Grafana has a host port on the NAS and is never routed through the Cloudflare Tunnel.

**Decision.**

```
services (OTel SDK in service-kit) ──OTLP──▶ otel-collector ──▶ Tempo       (traces)
                                              │  memory_limiter ──▶ Loki        (logs, native OTLP)
Kafka, Postgres, containers ◀── receivers ───┘  redaction       ──▶ Prometheus  (metrics, OTLP receiver)
                                                 batch                  │
                                                               Grafana ◀┘ (all three, correlated)
```

- **Instrumentation.** Every service uses the OpenTelemetry Node SDK, set up once in `packages/service-kit` (`startTelemetry`), exporting OTLP/HTTP to whatever `OTEL_EXPORTER_OTLP_ENDPOINT` names. Services never talk to Loki, Tempo or Prometheus directly. Services are ESM, so the SDK starts from `node --import ./dist/instrumentation.js`, which installs import-in-the-middle's synchronous loader hooks (`module.registerHooks`, Node ≥ 24.11.1) before the app is imported.
- **Collector** (`otel-collector`, contrib distribution) is the one pipeline for all telemetry:
  - Processors: `memory_limiter`, `batch`, and redaction of sensitive attributes (cookies, `authorization` headers, session ids, emails) before anything is stored.
  - Receivers beyond OTLP: `kafkametrics` (consumer lag per group), `postgresql` (connections, database size; a read-only monitoring role), `docker_stats` (CPU and memory per container; the Docker socket mounted read-only into the collector only). For these the collector also joins the `internal` network.
  - Sampling: keep 100% of traces (the volume is tiny). Tail sampling is a later experiment.
- **Traces → Tempo.** Auto-instrumentation for HTTP, gRPC, Prisma/pg. Trace context is propagated through gRPC metadata and through Kafka headers (`traceparent`), so one trace follows a sheet edit from the browser request, through `game`, the outbox relay, Kafka, and into `activity`. Tempo's metrics generator writes span metrics and the service graph to Prometheus.
- **Logs → Loki.** pino JSON with `trace_id` and `span_id` (added by a pino mixin from the active span). Each service writes to stdout (so `docker logs` still works) and sends the same records over OTLP through the collector into Loki's native OTLP endpoint.
- **Metrics → Prometheus.** Request rate, error rate and latency per RPC and per REST route; Kafka consumer lag per group; outbox backlog (unsent rows); DLQ size; Node runtime metrics; container resources. The collector pushes to Prometheus's OTLP receiver, so there are no scrape targets to maintain per service.
- **Grafana** is the single UI. Datasources, dashboards and alert rules are provisioned from files in `infra/observability/grafana/` (no click-ops that would be lost on a rebuild). Datasources are linked: a log line's `trace_id` opens the trace in Tempo, a span opens its logs in Loki, and latency panels show exemplars that link to traces. Logs are browsed in Explore and the Logs Drilldown app with LogQL.
- **Dashboards (starter set):** service overview (rate, errors, latency), Kafka (lag, DLQ, outbox backlog), Postgres, NAS resources per container.
- **Alerts:** service down, error rate up, consumer lag growing, outbox backlog growing, DLQ not empty, disk filling. Contact point: Telegram or Discord (open question 9).
- **Retention**, set explicitly so the NAS disk doesn't fill: logs 30 days, traces 7 days, metrics 30 days. Storage is the local filesystem on TrueNAS datasets.
- **Local development** uses `grafana/otel-lgtm` (ADR-009). The service config is the same; only the OTLP endpoint differs.

**Why.** Without tracing, debugging across services and an asynchronous hop is guesswork. Being able to follow an event end to end is the main skill this project is meant to build. A collector in front of separate Loki, Tempo and Prometheus, with Grafana on top, is the common production setup for OpenTelemetry. `otel-lgtm` packs the same tools into one container meant for development and demos, without control over retention, storage or upgrades, so it stays in development only.

**Consequences.**
- Five more containers in production. Each gets a memory limit; together they should stay within about 2 GB.
- Moving to Kubernetes later (ADR-013) keeps the same shape: the collector becomes a Deployment or DaemonSet, and the backends become Helm charts.
- Remote access to Grafana, if wanted, goes through Cloudflare Access with a login, never as a public route.

---

## ADR-011 — Exposure: Cloudflare Tunnel
**Status:** Accepted

**Decision.** The public domain points to a Cloudflare Tunnel. `cloudflared` connects outbound and forwards to `edge`. No router ports are opened. TLS terminates at Cloudflare.

**As deployed (2026-12-22).** The NAS already has a tunnel (the TrueNAS `cloudflared` app) for `*.cyber-home.xyz`, ending at Traefik, which routes each hostname to an app's host port with its own Let's Encrypt certificate. Meridian reuses it: `meridian.cyber-home.xyz` → Traefik (route in `/mnt/apps/traefik/config/dynamic-services.yml`) → `edge` on host port 28080. One tunnel for the whole NAS instead of one per app; the cost is that `edge` is reachable on the LAN at that port, which only serves what the public gets anyway. Traefik streams responses unbuffered, so SSE still works.

**Consequences.**
- Client IPs (2026-12-28): Cloudflare puts the visitor's address in `CF-Connecting-IP`, but `edge` sees Traefik's requests coming from a Docker network gateway, and `:28080` is reachable on the LAN, where anyone can forge that header. So `edge` (Caddy `trusted_proxies` from `EDGE_TRUSTED_PROXIES`, `client_ip_headers CF-Connecting-IP X-Forwarded-For`) believes the header only from the NAS's Docker address pool, `172.16.0.0/12` (the LAN is `192.168.88.0/24`), and otherwise uses the peer address. It sends `gateway` a single `X-Forwarded-For` with the result; `gateway` trusts exactly that one hop (Express `trust proxy` 1), so `req.ip` and the request log's `clientIp` are the visitor. Limit: a LAN client sending through Traefik directly (not via Cloudflare) could still forge `CF-Connecting-IP`; acceptable while nothing makes decisions on the IP. Before rate limiting or IP-based rules, have Traefik strip `CF-Connecting-IP` from requests that don't come from `cloudflared`.
- Only `edge` is reachable through the tunnel. Kafka, kafka-ui, Grafana, Postgres and CouchDB are never exposed. Grafana and kafka-ui are LAN only (or behind Cloudflare Access later).
- SSE responses must not be buffered: `edge` flushes immediately for `/api/live/*`.

---

## ADR-012 — CI/CD: GitHub Actions → GHCR → TrueNAS
**Status:** Accepted

**Decision.**
- **On pull request** (which tests run where is defined in ADR-017):
  - `buf lint` and `buf breaking --against main` on `proto/`.
  - `turbo lint typecheck test build`, limited to affected packages. Includes the Storybook story tests of `packages/ui`.
  - Env checks: generated env docs are up to date and compose matches each service's env schema (ADR-014).
  - `turbo test:int`: Testcontainers integration tests per service (real Postgres and Kafka).
  - System e2e: build the images, start the compose stack, run `apps/e2e` (Playwright). The HTML report and traces are uploaded as artifacts when it fails. Images are built with `docker buildx bake` from the compose file, with layers cached in the Actions cache per image (`type=gha`), then `docker compose --profile e2e up --wait`.
  - Phase 2: the hidden-content leak test on a fixture vault (ADR-015).
- **Changes that skip the slow jobs.** When every changed file is in `docs/`, `openspec/`, `.claude/` or is a root Markdown file, the integration and e2e jobs are skipped, on pull requests and on `main`; the Buf, static and env checks still run. `infra/ci/needs-full-ci.sh` decides. It lists what is safe to skip rather than what must run, so a new folder gets the full CI by default. Jobs are skipped with `if:` and not the workflow with `paths-ignore`, because a skipped job counts as passed for a required check, while a skipped workflow leaves it pending.
- **Scheduled (nightly or weekly):** the full e2e suite on `main`, and mutation testing (ADR-017).
- **Not in CI:** visual regression screenshots of the UI kit run locally only (ADR-017).
- **Cost.** The repository is public, so GitHub-hosted standard runners are free with no minute limit. The limits that matter are per job: 6 hours, a Linux runner with 4 vCPUs, 16 GB RAM and about 14 GB of free disk, and up to 20 concurrent jobs. The whole compose stack fits on one runner. Docker layer and pnpm caches use the 10 GB Actions cache. If PR runs get slow, shard e2e across jobs before dropping anything from PRs.
- **On push to `main`:** after every PR check passes on `main`, build and push one image per service to GHCR (`ghcr.io/<owner>/meridian-{edge,gateway,identity,game}`), tagged `main` and `sha-<short>`, only for services whose code or dependencies changed. `infra/ci/changed-images.sh` decides: `turbo ls --affected` against the previous tip of `main` (dependents included), plus paths Turbo doesn't attribute to a package (`proto/`, the Dockerfiles, the Caddyfile, root manifests); a first or force push publishes every image. Builds are `linux/amd64` only (the NAS) and share the e2e job's layer cache.
- **Manual run** (`workflow_dispatch` on `main`): every check, then every image, e.g. for the first deploy or after a base image update.
- **Images are public.** The repository is public, images hold no secrets or vault content, and private GHCR packages would run into the free plan's storage and transfer limits (a `sha-` tag per merge). The NAS pulls without credentials.
- **Deploy: manual for now** (open question 4, 2026-12-22). The NAS runs `:main`; the GM redeploys the TrueNAS app (pull images, `compose up`) when they choose, never in the middle of a session. Pinning a `sha-` tag rolls back. Automatic updates come later: a TrueNAS cron job calling the app's pull-and-redeploy keeps compose's `depends_on` order (migrations before services), which Watchtower's per-container swaps would not.
- Images never contain vault content or secrets.

---

## ADR-013 — Kubernetes-ready now, Kubernetes later
**Status:** Accepted (migration itself is Proposed)

**Decision.** Phase 1 runs on Compose, but services are written as if they will run on Kubernetes:

- Stateless processes. All state in Postgres or Kafka. No shared files between services in phase 1.
- All config from environment variables. Secrets never baked into images.
- Liveness and readiness endpoints (ADR-003), graceful shutdown that stops consuming, finishes in-flight work and commits offsets.
- Images run as non-root, have a healthcheck, and are small (`turbo prune`, multi-stage builds).
- Migrations are separate one-shot jobs, not run on service startup.

**Later migration path** (a learning track of its own): a k3s VM on TrueNAS → Helm chart per service (or one umbrella chart) → Argo CD for GitOps from this repo → Strimzi operator for Kafka → CloudNativePG for Postgres → optional service mesh (Linkerd) for mTLS between services.

---

## ADR-014 — Secrets, configuration, and backups
**Status:** Accepted (backups: Proposed)

### Secrets

- GitHub stores only what CI needs (`GITHUB_TOKEN` for GHCR). CI uses the fake OAuth provider, so it needs no Google credentials.
- Runtime secrets live in `.env` (development) or, on the NAS, in `/mnt/apps/meridian/meridian.env` (root only; a copy in the GM's Vaultwarden), never committed. Each compose file has a generated example of exactly the variables it reads (`.env.example`, `meridian.env.example`). No secrets manager: about eight values, read once at start, don't justify one. Secrets in production: per-service `DATABASE_URL`s, `POSTGRES_PASSWORD`, `GOOGLE_CLIENT_ID/SECRET`, `ADMIN_EMAIL`, `CLOUDFLARE_TUNNEL_TOKEN`, `GRAFANA_ADMIN_PASSWORD`; phase 2 adds `COUCHDB_URL/USER/PASSWORD`, `LIVESYNC_PASSPHRASE`.
- Each service receives only the variables and secrets it needs.
- Sessions need no signing secret: tokens are random and stored hashed (ADR-008), so there is no `SESSION_SECRET`. Sign-in settings are on `identity` (`OAUTH_PROVIDER`, `OAUTH_REDIRECT_URL`, `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`) and the gateway (`PUBLIC_ORIGIN`, `SESSION_COOKIE_SECURE`); setup in `docs/runbooks/google-sign-in.md`.

### Typed configuration: a shared catalogue, picked per service

**Decision.**
- **Catalogue.** `packages/service-kit` holds an env catalogue: every variable used by more than one service is defined once, as a Zod schema with metadata (`description`, `secret: true|false`, `example`). Shared groups are defined there too: `databaseEnv`, `kafkaEnv`, `otelEnv`, `httpEnv`, `grpcClientEnv('identity')`.
- **Per-service schema.** Each service declares its own env in `src/config/env.ts` by picking catalogue entries and groups and adding its own variables (e.g. `GOOGLE_CLIENT_SECRET` only in `identity`). There is no single global schema: a service's type contains only what it uses.
- **Startup.** `service-kit` parses the schema once at startup into a typed, injectable config object. Missing or invalid values stop the process with a clear message. Rules across variables (e.g. Google credentials required when `OAUTH_PROVIDER=google`) are a `check` on the service's schema and fail startup the same way. Secrets have no defaults (they may be optional) and are redacted wherever config is logged or printed in errors.
- **Generated, not hand-written:** `pnpm env:generate` reads every service's schema and generates `docs/env.md` (which variable each service uses, secret or not) and `infra/compose/.env.example`. The example lists exactly the `${NAME}` values the compose files read from the environment, each described by the schema variable it feeds (secrets left empty); values only infra containers use are described in an `x-meridian-env:` block in the compose file.
- **CI checks** (ADR-012, `pnpm env:check`): the generated files are up to date, and each service's compose `environment:` sets every required variable of its schema and nothing the schema doesn't declare (optional variables only when overriding a default; no `env_file:`).
- **Web app.** The SPA has no runtime config: it is same-origin, so it needs no API URL. Anything Vite puts into the bundle at build time (`VITE_*`) is public, so it is never a secret.
- **Later (Kubernetes):** the same schemas generate Helm `values.schema.json`, and the `secret` flag decides ConfigMap vs Secret.

**Why.** One place to look up any variable, with no duplicated definitions, while each service still sees and is typed against only its own config. Generating the docs from the schemas means they can't drift from the code.

### Backups

- **Not part of the app's deploy (2026-12-22):** the NAS owner sets up backups for the whole NAS (it has a single disk and no snapshot or replication tasks yet). What Meridian needs from them:
- Nightly `pg_dump` of the `identity` and `game` databases to a dataset with ZFS snapshots and retention. `activity` and `lore` are rebuildable by replaying Kafka. A restore is tested once before players rely on sheets. Kafka data is not backed up (Postgres plus the outbox are the source of truth).

---

## ADR-017 — Testing strategy
**Status:** Accepted

*(Numbered after the phase 2 ADRs because it was added later. It applies from phase 1.)*

**Decision.** Tests follow the layers, so each rule is tested once, at the lowest level that can prove it. How to write each kind is in the `backend-testing`, `frontend-testing` and `e2e-testing` skills.

| Level | What it proves | Tool | Where | Runs |
|---|---|---|---|---|
| **Backend unit** | Domain rules, use cases, mappers, config schemas | Vitest, in-memory adapters, `FixedClock` | next to the code, `*.spec.ts` | local, every PR (`test`) |
| **Backend integration** | Real adapters: Prisma repositories, outbox, relay, Kafka consumers, DLQ | Vitest + **Testcontainers** | `*.int-spec.ts` | local (Docker), every PR (`test:int`) |
| **Service entry points** | gRPC controllers and gateway REST routes are wired and mapped right | Vitest, Nest test server, `supertest`, faked neighbours | `test/*.e2e-spec.ts` | local, every PR |
| **Web unit** | Hooks, feature UI states, forms, helpers, validation rules | Vitest + Testing Library | `apps/web`, `packages/api-schemas` | local, every PR |
| **UI kit stories** | Each component and state renders, behaves, and passes accessibility checks (axe) | Storybook stories run as tests (Storybook Vitest addon, real Chromium) | `packages/ui` | local, every PR |
| **UI kit visual** | Components still look the same (screenshot comparison) | Playwright `toHaveScreenshot` on each story, inside the pinned Playwright Docker image | `packages/ui`, baselines committed | **local only**, run when the UI changes |
| **System e2e** | User flows across the whole system: browser → gateway → services → Kafka → `activity` → SSE | Playwright (browser and API tests) against the full compose stack | `apps/e2e` | local, every PR, nightly |
| **Mutation testing** | Unit tests actually catch bugs, not just run code | Stryker on `domain/` and `application/` | backend services | weekly or manually; a report, not a gate |

### Backend unit tests: what is covered

No coverage percentage gate (easy to game). The rule is about behaviour:
- **Domain:** every rule and every error code.
- **Use cases:** the normal path, each error, and the permissions matrix for every write (GM allowed, assigned player allowed, other player `forbidden`, no actor `unauthenticated`); the events each use case emits.
- **Mappers:** proto ↔ domain, Zod ↔ proto, domain error → gRPC status → problem+json.
- **Config schemas:** missing secrets rejected; fake providers refused in production.
- **Consumer handlers** with fakes: duplicates skipped, older versions ignored.
- **Not unit-tested:** generated code, Nest module wiring, Prisma adapters (they get integration tests instead).

### Integration tests with Testcontainers

Testcontainers is a library that starts real Docker containers from inside a test (for example `postgres:18` or `apache/kafka`) on a random free port, hands the test the connection details, and removes the containers when the test file ends. Adapters are tested against the same Postgres and Kafka that run in production, with real migrations applied, instead of against mocks that only behave the way we assume. Each test file gets a fresh database. It needs only Docker, locally and on GitHub runners.

### UI kit: Storybook and visual tests

- Every component in `packages/ui` has stories for its variants and states. Stories double as tests (interactions and axe accessibility checks) and run on every PR, in headless Chromium that the CI job installs before `turbo test`.
- Visual regression is **local only**: a script runs Playwright inside the official Playwright Docker image, pinned to the same version as `@playwright/test`, screenshots every story at phone and desktop widths, and compares them to the committed baselines. Rendering inside one pinned image keeps fonts and anti-aliasing identical on any machine. When a change is intended, update the baselines and commit them with the change, so the PR shows the before and after images.

### System e2e: `apps/e2e`

- A separate workspace app, because these tests cover the whole system, not only the web app. It replaces the earlier "compose smoke test": the smoke check is the `@smoke` subset of this suite.
- Runs against the full compose stack with the **fake OAuth provider** (ADR-008, `backend-infra-adapter`), so tests sign in as test users without Google.
- Browser tests for user flows, and API tests (Playwright `request`) for REST rules and the SSE live stream that are faster to check without a browser.
- Projects: a phone (WebKit, close to Safari on iPhone at the table) and desktop Chromium.
- Each test creates its own uniquely named data through the public API, so tests run in parallel and need no database resets. Asynchronous results (Kafka → `activity`) are awaited with auto-retrying assertions or `expect.poll`, never fixed sleeps.

### Naming

Tests that prove an OpenSpec scenario are named `<capability> › <scenario title>`, at whatever level proves it. Every scenario has at least one such test.

**Why.** The microservices, Kafka and the UI kit only pay off as a learning project if changes can be made safely. Each level catches a different kind of bug at the lowest cost: rules in milliseconds with fakes, adapters against real infrastructure, wiring and asynchronous flows end to end. Visual tests stay local because baselines change often while the comic design is still settling, and Chromatic or similar services aren't worth the setup yet.

**Consequences.** PR checks need Docker (Testcontainers and the compose stack); GitHub-hosted runners have it, and a public repository has no minute limit (ADR-012). Load testing with k6 is a possible later experiment.

---

## ADR-018 — Portrait images: Postgres now, behind a storage port
**Status:** Accepted

**Context.** Character sheets have an optional portrait. Services are stateless (ADR-013), so images can't live in a container's filesystem. An S3-compatible store was considered; Postgres is simpler at this scale (a few dozen images of about 200 KB). The GM wants the storage swappable later with a change to one place only.

**Decision.**
- **Port.** `game` defines a `PortraitStorage` port in `application/ports`, in storage-neutral terms:
  - `put(image: ProcessedImage): Promise<StoredImageRef>`: stores bytes and returns a ref (`key`, `contentType`, `sha256`, `size`, `width`, `height`).
  - `get(key): Promise<StoredImage | null>`: bytes and metadata.
  - `delete(key): Promise<void>`: idempotent.
  - Keys are opaque strings made by the adapter's caller from the content hash (`portraits/<sha256>.webp`), never database ids or URLs.
- **First adapter: Postgres.** A `portrait_blob` table in the `game` database (`key` primary key, `content_type`, `bytes`, `sha256`, `size`, `width`, `height`, `created_at`). The sheet stores only `portrait_key`, with **no foreign key** to the blob table, exactly as it would point at an object in S3.
- **Processing is a separate port**, `ImageProcessor` (adapter: `sharp`): validates the format, resizes to at most 1024 px, converts to WebP, strips EXIF (GPS). Changing storage never touches it.
- **Use case written for the weaker guarantee.** `SetPortrait` assumes storage is **not** in the database transaction (true for S3): process → `put` the new image → in one transaction update `portrait_key` and write the outbox event → after commit, `delete` the old key. A failed step leaves at most an orphaned image, never a sheet pointing at a missing one. A small periodic job removes blobs no sheet references.
- **Stable HTTP surface.** The web app only knows `GET /api/sheets/:id/portrait` (gateway → gRPC `GetPortrait`), served with `ETag` = `sha256` and long cache headers; `PUT` and `DELETE` on the same path. No storage URLs or keys reach the browser.
- **Contract suite.** One `PortraitStorage` contract test suite runs against the in-memory fake and the Postgres adapter (`backend-testing`). A future adapter must pass the same suite.
- **Limits:** gateway accepts up to 5 MB, image types only; gRPC carries the original to `game` (raise the max message size for that one RPC) and the processed WebP back.

**Switching later (e.g. to RustFS, SeaweedFS or Garage over S3):** add an S3 adapter that passes the contract suite, select it by config in the composition root, add the store to compose and backups, and run a one-off copy of existing blobs by key. Use cases, gRPC and REST contracts, and the web app don't change.

**Why.** Postgres needs no new container and is covered by the existing backups. The port, opaque keys, no foreign key, and a use case that doesn't rely on one transaction are what make the swap a one-adapter change rather than a rewrite.

---

## ADR-019 — Authorization: namespaced permissions, the admin from config, relationships in the owning service
**Status:** Accepted (replaces the roles part of ADR-008)

**Context.** Sign-up is open to anyone with a Google account (ADR-008), so being signed in can't mean being trusted. ADR-008 had two fixed roles (`gm` from `GM_EMAILS`, otherwise `player`), with checks like "is the GM". The GM wants finer control: an admin grants specific powers to specific users, and more powers will come (campaigns, lore tools) without reworking every check. Google is the only sign-in method, so the first admin can't be created in the app.

**Decision.**

- **Two kinds of check, never mixed.**
  - **Permissions** are powers a user holds everywhere: "may create campaigns", "may manage permissions". They are granted to a user by an admin and stored in `identity`.
  - **Relationships** are rights over one specific thing: "may edit *this* sheet because it is assigned to me". They need no permission. The service that owns the data decides them in a domain policy (`SheetPolicy`, from the actor's campaign membership and the sheet's assignee). A rule may combine both kinds (a relationship, or else a permission), but each check names one of them explicitly.
- **Permission names: `<domain>.<resource>.<action>`**, lowercase, words in a segment joined by `-`.
  - `domain` is the bounded context that enforces it, which is the owning service: `identity`, `game`, `activity`, later `lore`.
  - `resource` is the aggregate in that domain, singular: `sheet`, `history`, `user`.
  - `action` is a verb: `create`, `read`, `update`, `delete`, or a domain verb such as `assign`.
  - A permission grants its action on **every** resource of that type (site-wide). Examples for phase 1, added by the specs that need them: `game.campaign.create`, `activity.history.read`. ~~`character.sheet.create`, `.assign`, `.update`, `.delete`~~ were retired in `add-character-sheets`: sheet rules became campaign relationships (ADR-020).
  - No wildcards in grants or checks. Each check names exactly one permission.
- **Catalogue.** Every permission is declared once in a small shared package, `packages/permissions` (`@meridian/permissions`): its name, a one-line description, and the domain that enforces it. It exports a `Permission` string-literal type, so a misspelt name fails to compile. Every service, the gateway and the web app use it; `identity` refuses to grant a name that isn't in it. On the wire (gRPC, REST, metadata) a permission is its plain string. A permission is never renamed or removed while granted: deprecate it, migrate the grants in `identity`, then delete it. A change that removes a permission deletes its stored grants (an `identity` migration) in the same deploy, as `add-character-sheets` did for `character.sheet.*`. An OpenSpec change that adds a permission adds it to the `access-control` spec's catalogue requirement.
- **Access is only permissions.** There is no admin flag or role at request time: a user holds exactly the permissions stored for them. Grants are direct, user → permission (`identity` table `user_permission`: `user_id`, `permission`, `granted_by` (null = the system), `granted_at`). Deny by default: no grant, no access.
- **The admin comes from config.** `identity`'s `ADMIN_EMAIL` (one email, compared case-insensitively with the email Google verified at the last sign-in) names the admin. *Admin setup* gives that user every catalogue permission they lack, as ordinary grants by the system: when they sign in (including the first sign-in, which creates the account, so an empty production database needs no seed or redeploy) and when `identity` starts (so permissions added by a deploy reach them). Startup also removes `identity.permission.manage` from every other user, so the setting alone decides who manages permissions. No request compares emails. Removing or changing `ADMIN_EMAIL` applies at the next `identity` restart; a former admin keeps their other permissions until someone revokes them.
- **Managing permissions is a permission that only config gives.** Listing users, granting and revoking need `identity.permission.manage`. The catalogue marks it not grantable: the API refuses to grant or revoke it (`PERMISSION_NOT_GRANTABLE`), so nobody can make themselves admin; only admin setup gives it and only startup takes it away.
- **Roles are optional bundles, later.** If named sets of permissions become useful (e.g. "GM" = `game.campaign.create` plus future GM tools), they are added in `identity` as a way to grant several at once. Code never checks a role, so adding them changes no check.
- **How permissions travel.**
  - `identity.ValidateSession` returns the user's stored permissions, so no other service knows what an admin is.
  - The gateway caches them with the session (~30 s, ADR-008) and forwards `x-user-id` and `x-user-permissions` (comma-separated) as gRPC metadata on every call made for a user. It replaces `x-user-role`.
  - Services build an `Actor` `{ userId, permissions }` with `can(permission)` from that metadata (`actorFromMetadata` in `service-kit`) and trust it, as they trust `x-user-id`: only the gateway can reach them (ADR-009 networks).
  - `identity` reads `identity.permission.manage` from its own database when it lists users or changes grants, not from metadata, so a just-revoked manager can't act during the cache window.
  - Readers (services, gateway, web) drop permission names they don't know instead of failing, so an old browser tab or a deprecated grant breaks nothing.
  - A grant or revoke reaches the user's requests within about 30 s, without signing in again.
- **Who enforces.** The service named by the permission's domain, in its use cases (`backend-architecture` §5). The gateway may refuse early with `@RequirePermission('…')`, but that is only a shortcut, never the real check. The web app gets the permissions from `GET /api/me` (permissions only: no admin flag) and uses them only to hide actions and gate routes (`<RequirePermission>`); it decides nothing.
- **Errors.** A missing permission is `PERMISSION_DENIED` / HTTP 403 with code `PERMISSION_REQUIRED` and the permission's name in `detail`. Granting or revoking a non-grantable permission is 400 `PERMISSION_NOT_GRANTABLE`; a name outside the catalogue is 400 `UNKNOWN_PERMISSION`. A failed relationship check keeps its own domain code (`SHEET_NOT_FOUND`, `CAMPAIGN_GM_REQUIRED`).
- **Later: scoped grants.** Campaigns (ADR-020) don't use them: being a campaign's GM or player is a relationship that `game` checks. If a per-campaign power that isn't membership is ever needed, a grant may gain a scope (`campaign:<id>`) and the check becomes `actor.can(permission, scope)`. Names and the catalogue don't change; the metadata format gets a versioned header when that happens.

**Why.** Checks against named permissions survive new features and new ways of bundling them; checks against roles have to be rewritten each time the meaning of a role shifts. Naming by domain makes the owner of each rule obvious and fits one-service-per-domain. The admin from config solves the first-admin problem with Google-only sign-in, without a setup race, a seed, a redeploy or a shell command on the NAS: the admin's first sign-in creates the account with every permission. Storing the admin's permissions as grants, instead of deciding "admin" on each request, keeps one source of access (the grants) and keeps emails out of request handling. Keeping relationship checks in the owning service keeps ADR-008's rule that a gateway bug can't grant edit rights. A policy engine (OPA, Casbin, OpenFGA) was considered and is overkill for a handful of permissions; OpenFGA is worth revisiting when campaign relationships arrive.

**Consequences.** `identity` owns users, sessions and grants. The `identity.user.v1` topic will carry `UserPermissionsChanged`, so `activity` can show who granted what. A user with no grants can sign in, read public lore, and edit sheets assigned to them; nothing else.

---

## ADR-020 — Game service: campaigns, membership as a relationship, invite links
**Status:** Accepted (resolves open question 12; replaces the planned `character` service)

**Context.** Character sheets belong to a campaign: the campaign decides who the GM is, who is at the table, and so who may see, assign and edit a sheet. Open question 12 leaned towards building sheets first and moving them into a default campaign later, which would mean a nullable `campaignId`, a data migration and rewriting every sheet rule. ADR-002 planned sheets in their own `character` service; with campaigns, nearly every sheet rule needs membership.

**Decision.**

- **Campaigns come first**, before any sheet exists. Every sheet will belong to exactly one campaign from creation.
- **One `game` service owns everything played in a campaign:** campaigns and their members now, character sheets and assignments next, later game features (dice rolls, sessions). It has its own `game` database. Membership and sheets share one database and one transaction, so a removed player loses access at once and sheets never depend on another service being up. Inside, one module per aggregate (`campaigns`, `characters`), joined only through facades (`backend-architecture`), so a module can still be split out if it grows. Separate `campaign` and `character` services were considered: membership would travel over gRPC on every sheet request, or as a Kafka-fed copy with a window where a removed player could still edit, which is cost without benefit at this scale.
- **Business terms, not roles.** "Player", "GM" and "admin" describe what a user can do; code checks only permissions (ADR-019) and relationships:
  - **Player:** any signed-in user; joining a campaign through its invite link makes them a player of it. No permission needed.
  - **GM:** creating a campaign needs `game.campaign.create`; the creator becomes that campaign's GM. Being a campaign's GM is a relationship, so one user can be GM of one campaign and a player in another, and losing the permission later doesn't remove them as GM.
  - **Admin:** whoever holds `identity.permission.manage`. The admin grants `game.campaign.create` and gets **no** access to other people's campaigns.
- **Membership is a relationship, not a scoped grant.** `campaign_member` (`campaign_id`, `user_id`, `membership` = `gm` | `player`), one GM per campaign (its creator). `game` checks it in a domain `CampaignPolicy` in its use cases. It is never cached in the gateway, so a removal applies on the next request. ADR-019's scoped grants stay a possible later step; campaigns don't need them.
- **Members only.** A non-member gets 404 `CAMPAIGN_NOT_FOUND` for a campaign, whatever their permissions, so they can't tell it exists. A member without GM rights gets 403 `CAMPAIGN_GM_REQUIRED` for GM actions.
- **Invite links.** One code per campaign, `/join/<code>`: 16 random bytes, base64url, stored as plain text (the GM sees the link again whenever they open the campaign) with a unique index. The GM regenerates it, which kills the old one. A leaked code only lets someone join as a player, which the GM sees and can undo. Codes are never logged. No expiry or single-use links yet.
- **Member names** come from `identity.GetUserProfiles` (display name and avatar only, never email), composed by the gateway. A local copy from `identity.user.v1` replaces it once `game` consumes Kafka.
- **Sheet rules are relationships** (`add-character-sheets`, character-sheets spec). Every sheet belongs to one campaign and is assigned to at most one of its players. A domain `SheetPolicy` decides from the actor's membership, the sheet's assignee and its status:
  - The campaign's **GM** sees and edits every sheet in it, creates sheets (unassigned), assigns and unassigns them, archives, restores and deletes them.
  - A **player** sees and edits only the sheets assigned to them, and only while they are a member. They can create one sheet for themselves (assigned to them). Players don't see each other's sheets or the GM's unassigned ones (a hero's real name may be a secret identity).
  - Anyone else, the admin included, gets 404 `SHEET_NOT_FOUND`. No permission is involved.
  - At most one active sheet per player per campaign (a partial unique index).
  - **Former members keep their assignment.** Removing a player doesn't touch their sheets; they lose sight of them because membership is checked on every request, the GM sees them as assigned to a former member, and a player who rejoins gets them back. This keeps `campaigns` from depending on `characters`: `characters` reads membership only through the `campaigns` facade.
- **Power reserve changes and their reasons belong to `game`** (`sheet-layout`). Each change of a sheet's level writes a `power_reserve_change` row (old and new level, optional reason, who, when, the version it gave the sheet) in the same transaction, and the rows are deleted with the sheet. The reason is text a player wrote and it exists nowhere else, so it can't live only in `activity`, which is a rebuildable projection. `activity` may list level changes later from `game`'s events, but it doesn't own the reasons. Saving a sheet's content never changes the level, so none goes unrecorded.
- **Kafka:** `game` publishes sheet events for `activity` (the history change after `add-character-sheets`), and takes part in bringing the vault into campaigns in phase 2. Membership needs no events while nothing outside `game` reads it.

**Why.** Membership is the consistency boundary for every sheet rule, so it lives with the sheets. Relationships keep "GM of this campaign" next to the data and out of the permission cache. Starting with campaigns avoids a migration and a second version of every rule.

**Consequences.** The planned `character` service, database, image and `character.sheet.v1` topic become `game`, `game.sheet.v1`. The global `character.sheet.*` permissions are retired by `add-character-sheets`, with **no** `game.sheet.*` replacement: each would only repeat what the GM relationship gives, or give power over every campaign, which this ADR rules out for the admin. An `identity` migration deletes their stored grants in the same deploy. A `game.campaign.manage-any` for support access stays a possible later step. Attaching a vault to a campaign (several vaults in phase 2) is still open.

---

## Phase 2 — Lore (Proposed)

### ADR-015 — Visibility (`hidden`) is enforced before anything is published
**Status:** Accepted (applies from phase 2)

`packages/vault` holds one function, `isPublished(note)`, that every consumer uses. A note is excluded if:
- frontmatter has `hidden: true`, **or**
- it is under `_templates/`, **or**
- it has no valid `type` (fail closed).

`vault-ingest` applies it **before writing to Kafka**, so hidden content never enters a topic, a database, the wiki, the search index, the graph, backlinks, or the `media` volume. When a note becomes hidden or is deleted, `vault-ingest` publishes a tombstone and every consumer removes it. Attachments are published only when a published note references them. Wikilinks to hidden notes render as plain text, so slugs don't leak. Quartz has its own filter plugin as a second guard.

Unit tests cover each rule. A CI check builds a fixture vault through the whole pipeline and asserts no hidden content appears in any output.

### ADR-016 — Vault ingestion from Self-hosted LiveSync
**Status:** Proposed (implementation approach to be confirmed by a spike)

- The GM's vault syncs via **Self-hosted LiveSync** into CouchDB on the same TrueNAS, with E2E encryption on.
- **`livesync-bridge`** decrypts and mirrors the vault as plain files into a `vault` volume (read-only for everyone else). *Fallback:* decrypt in `vault-ingest` with LiveSync's common library.
- **`vault-ingest`** watches the volume, debounces (about 30–60 s), parses notes, applies `isPublished`, and publishes changed notes to `lore.note.v1` (compacted, keyed by note id), plus tombstones. It copies referenced attachments to `media`. Full resync on startup and daily.
- **`lore`** consumes the topic into its database and serves entities, the Registry and recaps over gRPC to the gateway.
- **`wiki-builder`** consumes the topic, keeps an export tree, and runs a debounced Quartz build into `wiki-site` with an atomic swap. `edge` serves it at `/wiki` (`baseUrl` includes `/wiki`; `$uri`, `$uri.html`, `$uri/index.html` resolution).
- **Spoiler risk:** anything saved without `hidden: true` goes public within about a minute.
- The E2E passphrase and CouchDB credentials stay on TrueNAS. CouchDB is not routed through the tunnel.

---

## Open questions

1. ~~Character sheet model~~: decided in `openspec/specs/character-sheets` (`add-character-sheets`): hero and real name, four stats (Brawler, Stuntman, Tactician, Symbol; −6 to +6), power reserve 0–5 with an English line per level, origin, abilities, limitations, signature moves, allies and enemies. Field names are English; player content is kept as written. Portraits follow in `add-sheet-portraits` (ADR-018).
2. **Sheet ↔ PC note link (phase 2).** Sheets need a stable link to their PC note even if renamed. Options: vault path (breaks on rename), a frontmatter `id` in the PC template, or the LiveSync document id. *Leaning:* frontmatter `id`. Phase 1 adds no link column: `add-character-sheets` leaves it out, and the nullable `pc_note_id` is added when phase 2 needs it.
3. **Live view scope.** Does the GM's live view show only sheet changes, or also things like dice rolls or HP during a session later?
4. ~~Deploy trigger~~: manual redeploy on TrueNAS for now (ADR-012). Automatic updates later; Argo CD once on Kubernetes.
5. **Publish gate (phase 2).** Is "save without `hidden` = public within a minute" acceptable, or does the GM want a "Publish" step?
6. **livesync-bridge vs. own decryption (phase 2).** Spike before committing.
7. **Quartz theme (phase 2).** The app's UI kit is decided (ADR-006). Open: whether and how to theme Quartz to match it.
8. **Schema registry.** Is `buf breaking` enough, or add Apicurio/Confluent Schema Registry for runtime schema checks?
9. **Alert channel.** Grafana alerts to Telegram or Discord (ADR-010).
10. **Browser telemetry.** Add Grafana Faro for browser errors and page performance? It needs a public, rate-limited ingest route behind `edge`.
11. ~~Image storage~~: decided in ADR-018.
12. ~~Campaigns~~: decided in ADR-020 (campaigns first, in the `game` service; membership as a relationship; invite links). Still open for phase 2: attaching a vault to a campaign, and whether there is more than one vault.

---

## Supersedes

This document replaces the earlier plan (a single Next.js app with Auth.js, the vault baked into the image on the GM's Mac). `CLAUDE.md` has been updated to match.
