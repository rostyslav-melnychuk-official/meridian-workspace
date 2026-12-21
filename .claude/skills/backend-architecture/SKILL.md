---
name: backend-architecture
description: Core rules for any Meridian backend code (NestJS services in apps/gateway, apps/identity, apps/game, apps/activity, and later lore services). Covers layers (domain, application, infrastructure, presentation), import direction, the folder layout of a service, ports as abstract classes, facades, domain errors, logging, and the pre-PR checklist. Use before adding or changing a module, use case, port, adapter, controller or consumer in a backend service. Other backend-* skills build on this one.
---

# Backend architecture (every Meridian service)

Meridian is a set of small NestJS services (see `docs/architecture-decisions.md`). **Each service is built internally with the same layered, ports-and-adapters structure.** This skill is the core; task skills add detail:

| Task | Also read |
|---|---|
| Table, repository, migration, transaction | `backend-persistence` |
| New or changed RPC, calling another service | `backend-grpc-endpoint` |
| Publishing or consuming a Kafka event | `backend-events` |
| New REST endpoint for the web app | `backend-gateway-endpoint` |
| New external dependency or configurable infrastructure | `backend-infra-adapter` |
| Tests | `backend-testing` |

> `@meridian/service-kit`, `apps/identity` and `apps/gateway` exist (walking skeleton: `IdentityService.Ping` and `GET /api/ping`); copy their wiring. `@meridian/messaging`, `game` and `activity` describe the target shape. When the real code differs, follow the code and update this skill.

## 1. Goal

Business logic does not depend on frameworks, databases, transports or SDKs.

- **Domain** and **application** say what they need through **ports** (abstract classes).
- **Infrastructure** provides **adapters**: Prisma, gRPC clients, Kafka, Google OAuth.
- The Nest **module** binds each port to an adapter, in one place.

So use cases are unit-tested without Postgres, Kafka or gRPC, and swapping an adapter never touches business code.

## 2. Layers and import direction

Dependencies point inward: presentation → application → domain. Infrastructure → application + domain.

| Layer | Responsibility | Contains | May import |
|---|---|---|---|
| **Domain** | Entities, value objects, invariants, policies | Pure TS classes and functions, domain errors | Only its own module's `domain/` |
| **Application** | Use cases: orchestrate domain + ports; transactions; data-dependent authorization | One class per use case, **port definitions**, the module facade | Its own domain; other modules' facades (same service only) |
| **Infrastructure** | Talk to the outside world | Prisma repositories + mappers, gRPC client adapters, outbox adapter, OAuth client, dynamic modules | Application ports, domain, frameworks/SDKs |
| **Presentation** | Entry points | gRPC controllers, Kafka consumers, REST controllers (gateway only); mapping transport ↔ domain | Application use cases / facade |

Hard rules:

1. `domain/` imports nothing from NestJS, Prisma, `@grpc/*`, Kafka, Node I/O, other modules, **or `@meridian/contracts`** (generated proto types are transport types; map them at the edges).
2. `application/` never imports `infrastructure/` or `presentation/`. It knows only ports.
3. Only `infrastructure/` imports Prisma, `@grpc/grpc-js`, Kafka clients, HTTP clients, SDKs.
4. Nothing reads `process.env` except the service's config (built with `@meridian/service-kit`). Everything else gets typed config through DI.
5. Inside a service, a module never imports another module's repositories or infrastructure. It imports only `<other>/<other>.facade.ts`.
6. **Another service is I/O.** Use cases reach other services only through a port in `application/ports/` (e.g. `PlayerDirectory`), implemented by a gRPC client adapter or by a local copy built from events. Use cases never see gRPC or Kafka types.
7. An app never imports from another app. Share code only through `packages/*`.

Lint enforces rules 1–3: a service's `eslint.config.js` adds `backendLayers()` from `@meridian/config/eslint`, which uses `no-restricted-imports` per layer folder (`src/modules/*/domain`, `src/modules/*/application`). Add a rule when you add the first folder it protects.

## 3. Layout of one service

```
apps/<service>/
├── prisma/                       # schema.prisma + migrations (see backend-persistence)
├── src/
│   ├── instrumentation.ts        # startTelemetry(env), loaded with `node --import` before main
│   ├── main.ts                   # bootstrapService(env, { appModule, configure })
│   ├── grpc-options.ts           # gRPC server options (package, protoFile, port), shared with tests
│   ├── app.module.ts             # composition root: config, infra dynamic modules, feature modules
│   ├── config/env.ts             # this service's env schema
│   ├── config/<service>.config.ts # typed config class built from the env, provided by AppModule
│   ├── infrastructure/database/  # service-wide infra: DatabaseModule (Prisma client, CLS transactions, readiness)
│   ├── generated/prisma/         # Prisma client (`pnpm generate`, not committed)
│   └── modules/
│       └── <feature>/
│           ├── domain/           # entities, value objects, policies, errors (pure)
│           ├── application/
│           │   ├── ports/        # abstract classes = injection tokens
│           │   └── use-cases/    # one class per use case
│           ├── infrastructure/
│           │   ├── persistence/  # Prisma repositories + mappers
│           │   ├── clients/      # gRPC client adapters for other services
│           │   └── messaging/    # outbox adapter, event mappers
│           ├── presentation/
│           │   ├── grpc/         # gRPC controllers + proto ↔ domain mappers
│           │   ├── kafka/        # event consumers
│           │   └── http/         # gateway only (and identity's OAuth routes)
│           ├── <feature>.facade.ts   # only if another module in this service needs it
│           └── <feature>.module.ts   # binds ports → adapters
└── test/                         # e2e / integration
```

Startup, with `@meridian/service-kit`:

```ts
// src/instrumentation.ts: imports only the kit's env and telemetry entry points
import { startTelemetry } from '@meridian/service-kit/telemetry';
import { gameEnv } from './config/env.js';
startTelemetry(gameEnv);

// src/main.ts
await bootstrapService(gameEnv, {
  appModule: (env) => AppModule.forRoot(env),   // maps env → GameConfig provider
  configure: (app, env) => { app.connectMicroservice({ transport: Transport.GRPC, options: { url: `0.0.0.0:${env.GRPC_PORT}`, /* … */ } }); },
});
```

Run it as `node --import ./dist/instrumentation.js dist/main.js`: OpenTelemetry's ESM hooks must be in place before Nest, Express, gRPC or pg are imported. The kit adds JSON logging (nestjs-pino), `/healthz` and `/readyz` on `HTTP_PORT`, the `Clock` and `IdGenerator` ports, and graceful shutdown on `SIGTERM` (`/readyz` turns 503, `app.close()` runs the lifecycle hooks, telemetry is flushed, hard exit after `SHUTDOWN_TIMEOUT_MS`). A dependency the service needs before taking traffic is a provider extending `ReadinessCheck`; `/readyz` finds it without wiring. The gateway excludes the probes from its `/api` prefix.

Small modules skip empty folders. Most Meridian services have one or two modules; don't invent modules to fill the layout.

**The gateway is different:** it owns no data and has no domain layer. It is presentation (REST) + infrastructure (gRPC clients), with a thin application layer only if it composes several calls. See `backend-gateway-endpoint`.

## 4. Ports

Ports are **abstract classes** in `application/ports/`. Nest uses them directly as injection tokens: no string tokens, full typing.

```ts
// modules/characters/application/ports/sheet.repository.ts
export abstract class SheetRepository {
  abstract findById(id: SheetId): Promise<Sheet | null>;
  abstract save(sheet: Sheet): Promise<void>;
}

// modules/characters/application/use-cases/update-sheet-stats.use-case.ts
@Injectable()
export class UpdateSheetStatsUseCase {
  constructor(
    private readonly sheets: SheetRepository,     // port, not Prisma
    private readonly outbox: EventOutbox,         // port, not Kafka
    private readonly transactions: TransactionRunner,
    private readonly clock: Clock,
  ) {}
}

// modules/characters/characters.module.ts
providers: [
  UpdateSheetStatsUseCase,
  { provide: SheetRepository, useClass: PrismaSheetRepository },
],
```

Bindings: `useClass` by default; `useFactory` when the choice depends on config; `useValue` for tests and fixed values (`FixedClock`, in-memory adapters).

Port design:
- Speak **domain language** (`save(sheet)`), return domain objects, never Prisma models, proto messages or SDK responses.
- The adapter maps between external and domain models. External models never leave `infrastructure/`.
- The adapter translates external errors (Prisma `P2002`, gRPC `UNAVAILABLE`) into domain or application errors. Use cases never catch library errors.

**When to add a port** (at least one must hold, otherwise call the code directly):
1. it is I/O (database, network, another service, Kafka, filesystem, time, randomness);
2. the implementation differs per environment or is likely to change;
3. you need to fake it to unit-test a use case.

No generic repositories (`Repository<T>`). One repository port per aggregate with intent-revealing methods.

## 5. Use cases and authorization

- One class, one public `execute(input)` method. Input is a plain object of domain types plus the **`Actor`** (who is calling: `{ userId, permissions }` with `can(permission)`, ADR-019), built by presentation from gRPC metadata `x-user-id` / `x-user-permissions`.
- The service that owns the data decides access. Put the rule in the domain and call it from the use case. **Relationships** decide most rules: `SheetPolicy` decides from the actor's campaign membership (read through the `campaigns` facade) and the sheet's assignee: the GM edits any sheet in their campaign, a player only the sheets assigned to them. **Permissions** decide site-wide powers (`actor.can('game.campaign.create')` in `CreateCampaignUseCase`). Never check a role. Permission names are `<domain>.<resource>.<action>` from `@meridian/permissions`; a service checks only its own domain's permissions. Missing permission → `forbidden` with code `PERMISSION_REQUIRED`. The gateway only checks "is logged in" (plus optional early `@RequirePermission`).
- Multi-step writes that must be atomic, and every write that emits an event, run inside `TransactionRunner.run()` (see `backend-persistence`, `backend-events`).

## 6. Errors

- Domain and application throw **`DomainError` subclasses** (from `@meridian/service-kit`: `super(kind, code, message)`) with a stable `code` (`SHEET_NOT_FOUND`, `SHEET_NOT_ASSIGNED_TO_PLAYER`) and a `kind`:

| kind | gRPC status | HTTP (gateway) |
|---|---|---|
| `invalid` | `INVALID_ARGUMENT` | 400 |
| `unauthenticated` | `UNAUTHENTICATED` | 401 |
| `forbidden` | `PERMISSION_DENIED` | 403 |
| `not_found` | `NOT_FOUND` | 404 |
| `conflict` | `ALREADY_EXISTS` | 409 |
| `stale` (changed since the caller read it: optimistic concurrency) | `ABORTED` | 409 |
| `precondition` | `FAILED_PRECONDITION` | 422 |
| (anything else) | `INTERNAL` | 500 |

- Services map errors to gRPC status in one exception filter, `GrpcExceptionFilter` from `@meridian/service-kit/grpc` (registered as `APP_FILTER`), with the code in metadata `meridian-error-code`. Unknown errors become `INTERNAL` with no details. Only the gateway produces HTTP problem+json. Domain code never throws `RpcException` or `HttpException`.
- Errors are never swallowed. Rethrow, or log with context and return an explicit result. A `catch` that drops an error says why in a comment.

## 7. Logging and correlation

- Use Nest `Logger` (`new Logger(MyUseCase.name)`), which goes through `nestjs-pino`. Never `console.*`.
- The **correlation id is the OpenTelemetry `trace_id`**. `service-kit` adds `trace_id` / `span_id` to every log line, and the context flows through gRPC metadata and Kafka headers automatically. Don't pass ids around by hand.
- Log significant operations as structured fields: `this.logger.log({ sheetId, actorId, changed: ['strength'] }, 'sheet stats updated')`. Errors: `this.logger.error({ err, sheetId }, 'update failed')`.
- Add business ids (`userId`, `sheetId`). Never log tokens, session ids, OAuth codes or emails.
- Log in use cases, adapters, consumers and filters. `domain/` never logs.

## 8. Checklist before a PR

- [ ] Business rules live in `domain/` or a use case. None in controllers, consumers, guards or adapters.
- [ ] Use cases depend on ports only. No Prisma, gRPC, Kafka or proto types in `application/` or `domain/`.
- [ ] Other services are reached through ports.
- [ ] New ports meet the criteria in §4.
- [ ] Adapters map external ↔ domain models and translate errors.
- [ ] Permissions enforced in the owning service with the `Actor`.
- [ ] Config via typed DI. No `process.env` outside config.
- [ ] Atomic writes and every event emission use `TransactionRunner` (event → outbox in the same transaction).
- [ ] Domain errors have stable codes and a `kind`.
- [ ] Structured logs via `Logger`; no `console.*`; no swallowed errors.
- [ ] Tests per `backend-testing`.
- [ ] `turbo lint typecheck test` passes, including boundary rules and `buf lint` / `buf breaking` if `proto/` changed.
