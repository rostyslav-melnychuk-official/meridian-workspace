---
name: backend-testing
description: Testing strategy for Meridian backend services, following the layers. Covers Vitest unit tests for domain and use cases with in-memory adapters and FixedClock, port contract suites run against both fake and real adapters, Testcontainers integration tests for Prisma/Postgres and Kafka (outbox, idempotent consumers, DLQ), gRPC and gateway HTTP entry-point tests, what unit tests must cover, and mutation testing with Stryker. System tests across services are in e2e-testing. Use when writing or reviewing tests for any backend code, or when deciding what kind of test a change needs.
---

# Backend testing

Read `backend-architecture` first. The layers decide the test type. Where each level runs (local, PR, nightly) is in ADR-017.

| What | How | Needs |
|---|---|---|
| **Domain** (entities, policies, value objects) | Plain Vitest unit tests; cover every rule and error code | nothing |
| **Use cases** | Unit tests with in-memory adapters, `FixedClock`, `InMemoryTransactionRunner`, in-memory `EventOutbox`; assert state, emitted events and errors | nothing |
| **Port contracts** | One shared suite per port, run against **both** the in-memory and the real adapter | Docker for the real one |
| **Repository / outbox adapters** | Integration tests with Testcontainers Postgres; real migrations applied | Docker |
| **Kafka (relay, consumers)** | Testcontainers Kafka + Postgres | Docker |
| **gRPC controllers** | Mapper unit tests; a few tests through a real Nest gRPC server with fake use cases or in-memory adapters | Node only |
| **Gateway HTTP** | A few e2e tests per controller via `supertest`, gRPC client adapters faked | Node only |
| **Whole system** | Playwright system tests in `apps/e2e` against the full compose stack (`e2e-testing` skill); the old smoke test is its `@smoke` subset | Docker |
| **Test quality** | Mutation testing with Stryker on `domain/` and `application/`, weekly or manually; a report, not a gate | nothing |

## What unit tests must cover

No coverage-percentage gate. Cover behaviour instead:

- **Domain:** every rule and every error code.
- **Use cases:** the normal path, each error, the authorization matrix (below) for every write, and the events emitted.
- **Mappers:** proto ↔ domain, Zod ↔ proto, domain error → gRPC status (and gateway: gRPC status → problem+json).
- **Config schemas:** required secrets rejected when missing; fake providers refused when `NODE_ENV=production`.
- **Consumer handlers** with fakes: duplicates skipped, stale `aggregate_version` ignored.
- **Not unit-tested:** generated code, Nest module wiring, Prisma adapters (integration tests cover them).

If Stryker reports surviving mutants in a use case, a rule is untested: add the missing case rather than chasing a number.

## Testcontainers in one paragraph

[Testcontainers](https://node.testcontainers.org/) starts real Docker containers from test code (`new PostgreSqlContainer('postgres:18').start()`, the Kafka module for `apache/kafka`), on random free ports, and stops them when the test file ends. Integration tests apply the real Prisma migrations to that database and exercise the real adapter, so they catch SQL, mapping, transaction and Kafka-client mistakes that fakes can't. Only Docker is required, locally and on GitHub runners.

```ts
// prisma-sheet-repository.int-spec.ts
let pg: StartedPostgreSqlContainer;
beforeAll(async () => { pg = await new PostgreSqlContainer('postgres:18').start(); await migrate(pg.getConnectionUri()); }, 60_000);
afterAll(() => pg.stop());
sheetRepositoryContract(async () => withPrisma(pg.getConnectionUri()));
```

## Conventions

- Name tests that prove an OpenSpec scenario `<capability> › <scenario title>` (exactly as in `openspec/specs/<capability>/spec.md`), so searching a scenario finds its tests. Other tests are named by behaviour.
- Runner: **Vitest**, configured with `defineUnitConfig()` / `defineIntegrationConfig()` / `defineEntryPointConfig()` from `@meridian/config/vitest` (`vitest.config.js`, `vitest.int.config.js`, `vitest.e2e.config.js` per service). Nest DI needs decorator metadata; the preset turns it on in Vite's own transform (oxc), so no SWC is needed.
- Entry-point tests build the app as production does with `createTestServiceApp(env, loadEnv(env, {...}), { appModule, configure, override: (m) => m.overrideProvider(Port).useValue(fake) })` from `@meridian/service-kit/testing`. The gateway calls it with `supertest`; a gRPC service connects its microservice with its own `grpc-options.ts` and is called through a Nest gRPC client (`apps/identity/test/identity.e2e-spec.ts`).
- Files: `*.spec.ts` next to the code for unit tests; `*.int-spec.ts` for Testcontainers tests; `test/*.e2e-spec.ts` for e2e. Turbo tasks: `test` (unit, fast, no Docker), `test:int` (Testcontainers), `test:e2e` (entry points in-process), `test:mutation` (Stryker).
- Fakes live with tests (`application/ports/__fakes__/` or `test/fakes/`), never in production wiring.
- Use builders/factories for domain objects (`aSheet().assignedTo(player).build()`), not large inline fixtures.
- Time and ids are deterministic: inject `FixedClock` and `SequentialIdGenerator` from `@meridian/service-kit/testing`. Never `Date.now()` or random ids in assertions.
- One Testcontainers instance per test file (or global setup), a fresh database/schema per suite, migrations applied with `prisma migrate deploy`. `test/support/postgres.ts` in a service does this (`startTestDatabase()` runs the real Prisma CLI, as the migrate job does); the integration test then builds a small Nest testing module with `DatabaseModule.forRoot({ url })` and the adapter, and runs the port's contract suite against it.

## Port contract suites

```ts
// application/ports/__contracts__/sheet-repository.contract.ts
export function sheetRepositoryContract(make: () => Promise<{ repo: SheetRepository; cleanup(): Promise<void> }>) {
  describe('SheetRepository contract', () => {
    it('returns null for an unknown id', async () => { /* ... */ });
    it('saves and loads a sheet with the same state', async () => { /* ... */ });
    it('rejects a stale version with a conflict error', async () => { /* ... */ });
  });
}
// in-memory.spec.ts  → sheetRepositoryContract(() => inMemory())
// prisma.int-spec.ts → sheetRepositoryContract(() => withPostgres())
```

## Must-have tests for messaging

For any service that publishes or consumes events (`backend-events`):

- **Outbox:** a committed use case produces exactly one outbox row and one Kafka message with the right key, `event-type` and `traceparent`; a rolled-back transaction produces none.
- **Relay:** after a restart mid-batch, nothing is lost; duplicates are allowed, gaps are not; per-key order is kept.
- **Consumer idempotency:** delivering the same event twice changes state once.
- **Stale events:** an older `aggregate_version` doesn't overwrite newer state.
- **Poison message:** an undecodable or always-failing message ends in `<consumer>.dlq` with error headers, and the next message is still processed.
- **Replay:** resetting the consumer group and replaying rebuilds the same read model.

## Must-have tests for authorization

For every write use case: GM allowed, assigned player allowed (where the rule allows), other player and non-member get `not_found` (`SHEET_NOT_FOUND`, so they learn nothing), a player on a GM-only action gets `forbidden` (`CAMPAIGN_GM_REQUIRED`), missing actor gets `unauthenticated`.

## Checklist

- [ ] Domain rules and use cases unit-tested with fakes (no Docker in `test`).
- [ ] New adapters have an integration test; ports with fakes have a contract suite run against both.
- [ ] Messaging and authorization must-haves covered where they apply.
- [ ] Deterministic time and ids.
- [ ] Gateway/gRPC entry points have a few e2e tests, not exhaustive ones (rules are tested below them).
- [ ] User-visible flows that cross services have an `apps/e2e` test (`e2e-testing`).
