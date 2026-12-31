# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Project

Meridian is a web app for the superhero TTRPG campaign "NEW HEROES - MERIDIAN", played online. It serves digital character sheets, the campaign's lore wiki, session recaps, and the in-world Hero Registry ranking. Users are the GM, players, and the public. Phone (at the table) and desktop are both primary targets. The visual style is comic book.

The architecture is deliberately over-engineered for its scale: microservices, gRPC, Kafka, and observability are used to gain real experience with them. Don't simplify them away. Every pattern still needs a real job in the product.

All technical decisions and their reasons are in `docs/architecture-decisions.md` (ADRs). Read the relevant ADR before changing architecture, and update it when a decision changes.

How code is structured is in skills under `.claude/skills/`: `backend-*` (architecture, persistence, grpc-endpoint, events, gateway-endpoint, infra-adapter, testing), `frontend-*` (architecture, data, forms, ui-kit, testing), and `e2e-testing` (system tests in `apps/e2e`). Load `backend-architecture` or `frontend-architecture` before any backend or web change. Skills are the source of truth for code structure; update the skill when a convention changes.

## Commands

Node 24 (`nvm use`) and pnpm 12 (`packageManager` in `package.json`). Run from the repo root:

- `pnpm install`: install everything (dependency build scripts are off; see `allowBuilds` in `pnpm-workspace.yaml`).
- `pnpm turbo run lint typecheck test test:e2e build`: what CI runs. Add `--affected` to run only what changed against `main`; add `--filter <package>` for one package.
- `test` is unit tests (`*.spec.ts`), `test:e2e` boots a service in-process (`test/*.e2e-spec.ts`), `pnpm test:int` runs Testcontainers tests (needs Docker). System tests against the compose stack are `pnpm test:system` (Playwright in `apps/e2e`; start the stack first).
- `pnpm stack …` is `docker compose -f infra/compose/compose.dev.yml …`: `pnpm stack up -d` for Postgres, Kafka and otel-lgtm (Grafana on http://localhost:3001); `--profile full up -d --build` adds every service; `--profile e2e up -d --build --wait` is what `apps/e2e` and CI run against (edge on http://localhost:8080, serving the web build). Host ports can be overridden in `infra/compose/.env`.
- Web app: `pnpm --filter @meridian/web dev` (http://localhost:5173, `/api` proxied to edge on :8080) or `dev:mock` (no backend, MSW). The `edge` image (`infra/docker/edge.Dockerfile`) is Caddy plus the web build.
- A service's Prisma CLI: `pnpm --filter @meridian/identity prisma migrate dev --name <change>` with `DATABASE_URL` set to its dev database (`postgresql://identity:identity@localhost:5432/identity`).
- `pnpm env:generate` / `pnpm env:check`: regenerate or verify `docs/env.md` and `infra/compose/.env.example` from the services' env schemas.
- `pnpm generate`: regenerate `packages/contracts` from `proto/` (Turbo also runs it before builds).
- `pnpm buf:lint`, `pnpm buf:format`, `pnpm buf:breaking`: proto checks (breaking compares with `main`).
- `pnpm format` / `pnpm format:check`: Prettier (Markdown and `openspec/` are not formatted).
- One test file: `pnpm --filter <package> exec vitest run <path>`.
- UI kit (`packages/ui`): `pnpm --filter @meridian/ui storybook` (http://localhost:6006). Its `test` runs every story in headless Chromium with axe (once: `pnpm --filter @meridian/ui exec playwright install chromium`). `test:visual` / `test:visual:update` take screenshots inside the pinned Playwright Docker image; they are local only and the baselines are committed.
- Playwright MCP (`.mcp.json`, project scope) lets Claude drive a real browser: open Storybook or the running app to check layout at 360 px and on desktop.
- A built service runs as `node --import ./dist/instrumentation.js dist/main.js` (telemetry must load first).

Shared versions live in the `catalog:` of `pnpm-workspace.yaml`. Shared tsconfig, ESLint, Prettier and Vitest presets are in `packages/config`.

## Phases

1. **Character management (current):** Google login, permissions, campaigns (GM creates, players join by invite link), character sheets in a campaign, GM assigns sheets to players, change history, live sheet updates for the GM.
2. **Lore (later):** vault ingestion from LiveSync, Quartz wiki at `/wiki`, Hero Registry, session recaps.

## Layout

pnpm workspaces + Turborepo monorepo, TypeScript everywhere.

```
apps/
  web/           React SPA (Vite, React Router, TanStack Query)
  gateway/       NestJS backend-for-frontend: REST + OpenAPI + SSE, session cookie, gRPC client
  identity/      NestJS gRPC: Google OAuth, users, permissions, sessions
  game/          NestJS gRPC: campaigns and members, then sheets and assignments (ADR-020); publishes events via outbox
  activity/      NestJS: Kafka consumer; change history, live stream
  e2e/           Playwright system tests against the full compose stack
  vault-ingest/  (phase 2) vault → visibility filter → Kafka
  lore/          (phase 2) entities, Registry, recaps
  wiki-builder/  (phase 2) Quartz build
proto/           .proto contracts for gRPC and Kafka events (Buf)
packages/
  contracts/     TypeScript generated from proto/ (never edit by hand)
  api-schemas/   Zod schemas for the gateway REST API, shared with web
  ui/            @meridian/ui: comic-book UI kit (shadcn/ui, Tailwind tokens) with Storybook
  service-kit/   shared Nest bootstrap: env catalogue + typed config, logging, OpenTelemetry, health, shutdown
  messaging/     Kafka wrappers, outbox relay, idempotent consumers, DLQ
  permissions/   permission catalogue (`<domain>.<resource>.<action>`, ADR-019), shared by services, gateway and web
  vault/         (phase 2) vault parsing and isPublished()
  config/        shared tsconfig / eslint / prettier
openspec/        specs and changes (spec-driven development)
infra/compose/   compose.dev.yml (dev, CI), compose.yml (production, the NAS), Caddyfile, Postgres `db-init` script, generated env examples
infra/docker/    node-service.Dockerfile: one image per Node service (turbo prune, pnpm deploy)
infra/observability/  OTel Collector, Loki, Tempo, Prometheus configs; Grafana provisioning
docs/            architecture decisions (ADRs) and other docs for people; see docs/README.md
```

## Architecture rules

- **Browser → backend:** the SPA talks only to `gateway`, over REST/JSON at `/api` (same origin, no CORS). The browser never speaks gRPC.
- **Service → service, needs an answer now:** gRPC. Contracts live only in `proto/`. `buf lint` and `buf breaking` must pass; never make a breaking change to a published `v1` package, add a `v2` instead.
- **Service → service, something happened:** Kafka events (Protobuf payloads, keyed by entity id). Never write to the database and then to Kafka as two steps: write an `outbox` row in the same transaction. Consumers must be idempotent (`processed_event` table) and send poison messages to `<consumer>.dlq`.
- **Data:** one Postgres container, one database and role per service, Prisma per service. No cross-database access. Get other services' data by gRPC or a local copy built from events.
- **Authorization:** ADR-019. The gateway validates the session with `identity` and forwards `x-user-id` / `x-user-permissions` as gRPC metadata. Permissions are named `<domain>.<resource>.<action>` (e.g. `game.campaign.create`), declared once in `packages/permissions`, granted to users in the app by holders of `identity.permission.manage`; the user named by `ADMIN_EMAIL` is given every permission (as stored grants) at sign-in and on `identity` startup. Access is only a list of permissions, with no admin flag. Code checks permissions, never roles. The service that owns the data enforces both permissions and relationships (a player edits the sheets assigned to them without any permission). "Player", "GM" and "admin" are business terms, not roles: being a campaign's GM or player is a relationship that `game` stores (ADR-020).
- **Config:** each service declares its env as a Zod schema built from the shared catalogue in `service-kit`; nothing else reads `process.env`. `.env.example` and `docs/env.md` are generated from the schemas, never edited by hand.
- **Kubernetes-ready:** stateless services, config only from env, `/healthz` and `/readyz`, graceful shutdown, non-root images, migrations as separate one-shot jobs.
- **Observability:** every service uses `packages/service-kit` for OpenTelemetry and sends OTLP only to the collector, which routes to Tempo, Loki and Prometheus, viewed in Grafana (production too, LAN only). Development uses `otel-lgtm`. Trace context must propagate through gRPC metadata and Kafka headers.
- **Testing:** ADR-017. Unit tests with fakes, Testcontainers for real adapters, Storybook story tests for `packages/ui`, Playwright system e2e in `apps/e2e`. UI kit screenshot tests run locally only.

## Build and deploy

- GitHub Actions (public repo, free runners): on PRs, Buf checks, env checks, `turbo lint typecheck test build`, Testcontainers integration tests (`test:int`), and `apps/e2e` against the compose stack. Changes only to `docs/`, `openspec/`, `.claude/` or root Markdown skip the integration and e2e jobs (`infra/ci/needs-full-ci.sh`). Nightly/weekly: full e2e and mutation testing. On `main`, one image per changed service pushed to GHCR.
- Runtime: Docker Compose on the GM's TrueNAS SCALE server (Custom App), exposed only through a Cloudflare Tunnel to the `edge` (Caddy) container. Kafka, Postgres, Grafana, and kafka-ui are never exposed publicly (Grafana and kafka-ui are LAN only).
- Production: `infra/compose/compose.yml` as a TrueNAS Custom App at https://meridian.cyber-home.xyz (existing tunnel → Traefik → `edge` on host port 28080); install, update and rollback in `docs/runbooks/deploy.md`.
- Secrets live only in `meridian.env` on the NAS. Never commit secrets, and never bake secrets or vault content into images.
- Google OAuth redirect URIs need the public HTTPS domain in production and `localhost` in development.

## The vault (phase 2)

- The vault is the GM's real Obsidian vault, synced via Self-hosted LiveSync (CouchDB, E2E encrypted) and mirrored to plain files by `livesync-bridge`. Treat it as read-only and do not edit, move, or create files in it unless explicitly asked.
- The vault is the source of truth for all lore. The app and wiki only read it.
- Content is in Ukrainian, including filenames (e.g. `heroes/Чемпіон.md`). The UI is in Ukrainian and English (ADR-006); vault and player content is displayed as written, with no translation.
- Folders: `heroes`, `villains`, `npcs`, `characters` (player characters), `teams`, `organizations`, `locations`, `notes` (session recaps called issues, `Випуск N - <title>.md`), `Attachments` (images), and `_templates` (exclude from all output).
- Each note has YAML frontmatter with a `type` field: `hero`, `villain`, `npc`, `pc`, `team`, `organization`, `location`, `session`. `_templates/` shows the full field set for each type.
- Fields that drive features:
  - `rank` / `rank_prev`: Hero Registry position and previous position, on `hero`, `pc`, and `team`. The Registry is a single top list that shows rank movement.
  - `issue`, `date`, `heroes`: on `session` notes, for recaps.
  - `image`, `first_seen`, `status`, `affiliation`, `team`: wikilinks or values used to cross-link entities.
- Notes use Obsidian syntax: `[[wikilinks]]`, `[[Note|alias]]`, and image embeds like `![[Чемпіон - арт.jpg|300]]`.

## Visibility

Notes with `hidden: true` must be excluded from every output: Kafka topics, databases, wiki pages, search index, graph, backlinks, media, and app data. The GM reads everything in Obsidian, so there is no GM view of lore in the app. Logins exist for players editing their own character sheets, not to unlock lore.

`isPublished(note)` in `packages/vault` is the single rule (excludes `hidden: true`, `_templates/`, and notes without a valid `type`). `vault-ingest` applies it before publishing anything to Kafka; hidden or deleted notes become tombstones. Quartz's built-in drafts filter reads `draft`, not `hidden`, so the wiki also has a custom filter plugin as a second guard. Never filter only in the UI.

## Specs

New features start as OpenSpec changes in `openspec/` before implementation. The character sheet model is specified in `openspec/specs/character-sheets` (from `add-character-sheets`); sheets live in the `characters` module of `game`, inside a campaign, and who sees or edits one is a campaign relationship, not a permission.
