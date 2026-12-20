---
name: backend-infra-adapter
description: How to add configurable or swappable infrastructure to a Meridian backend service. Covers typed config from env (shared env catalogue in service-kit picked per service, Zod schemas with secret/description metadata, generated .env.example and docs/env.md, only place that reads process.env), NestJS dynamic modules with ConfigurableModuleBuilder and forRootAsync, exporting only ports, choosing adapters in the composition root, in-memory adapters for tests, and what belongs in @meridian/service-kit vs a service. Use when adding an external dependency (OAuth provider, clock, ID generator, HTTP API, storage), a new env variable, or a second implementation of an existing port.
---

# Infrastructure adapters and configuration

Read `backend-architecture` first (especially §4, when a port is justified).

## Configuration

ADR-014: a shared **env catalogue** in `@meridian/service-kit`, picked from **per service**. There is no global schema.

```ts
// packages/service-kit/src/env/catalogue.ts — each shared variable defined once
export const envVar = {
  DATABASE_URL: z.url().meta({ description: 'Postgres URL for this service\'s own database', secret: true }),
  KAFKA_BROKERS: z.string().meta({ description: 'Comma-separated host:port list', example: 'kafka:9092' }),
  LOG_LEVEL: z.enum(['debug', 'info', 'warn', 'error']).default('info').meta({ description: 'pino level' }),
  // …
};
export const kafkaEnv = { KAFKA_BROKERS: envVar.KAFKA_BROKERS, KAFKA_CLIENT_ID: envVar.KAFKA_CLIENT_ID };
export const otelEnv = { OTEL_EXPORTER_OTLP_ENDPOINT: envVar.OTEL_EXPORTER_OTLP_ENDPOINT, OTEL_SERVICE_NAME: envVar.OTEL_SERVICE_NAME };
export const grpcClientEnv = (svc: 'identity' | 'character' | 'activity') => ({ /* `${SVC}_GRPC_URL` */ });

// apps/character/src/config/env.ts — the service picks what it uses and adds its own
export const characterEnv = defineServiceEnv({
  ...databaseEnv, ...kafkaEnv, ...otelEnv, ...httpEnv, ...grpcClientEnv('identity'),
  SHEET_HISTORY_LIMIT: z.coerce.number().int().positive().default(100).meta({ description: '…' }),
});
```

- `defineServiceEnv` returns the schema plus metadata. `service-kit` parses it once at startup; invalid or missing values stop the process with a clear message (fail fast).
- Map the flat env to a typed, nested config provider (e.g. `CharacterConfig` with `cfg.database.url`, `cfg.grpc.identityUrl`). Inject it; **never read `process.env` anywhere else**.
- A variable used by two or more services goes in the catalogue; a variable only one service uses stays in that service's `env.ts`. Never copy a catalogue entry into a service with a different type.
- Every variable has a `description`. Secrets are marked `secret: true`, have no default, and are redacted whenever config is logged or shown in an error. Secrets come only from env (TrueNAS app env now, Kubernetes Secrets later), never from images.
- `infra/compose/.env.example` and `docs/env.md` are **generated** from the schemas (`pnpm env:generate`); never edit them by hand. Add the variable to the service's compose `environment:`; CI (`pnpm env:check`) fails if compose and the schema disagree or the generated files are stale. A service receives only the variables it needs.

## Dynamic modules for swappable infrastructure

Use a dynamic module when infrastructure has **configuration** or **more than one implementation** (real / local / test).

```ts
// packages/service-kit or apps/<svc>/src/infrastructure/<capability>/
export interface ClockModuleOptions { driver: 'system' | 'fixed'; fixedAt?: string }

const { ConfigurableModuleClass, MODULE_OPTIONS_TOKEN } =
  new ConfigurableModuleBuilder<ClockModuleOptions>().setClassMethodName('forRoot').build();

@Global()
@Module({
  providers: [{
    provide: Clock,                               // the port
    inject: [MODULE_OPTIONS_TOKEN],
    useFactory: (o: ClockModuleOptions) => o.driver === 'fixed' ? new FixedClock(new Date(o.fixedAt!)) : new SystemClock(),
  }],
  exports: [Clock],                               // export the port only
})
export class ClockModule extends ConfigurableModuleClass {}

// app.module.ts (composition root)
ClockModule.forRootAsync({ inject: [CharacterConfig], useFactory: (cfg: CharacterConfig) => ({ driver: cfg.clock.driver }) });
```

Rules:
- **Export only ports.** SDK clients, connection objects and helpers stay private to the module.
- **The composition root decides.** `app.module.ts` picks adapters from config. Use cases never branch on environment.
- `forRootAsync` whenever options come from config. Nothing reads config at import time.
- Switching provider per environment = a config change. Adding a provider = a new adapter class + one factory branch. No use case changes either way.

## Capabilities in Meridian

| Capability | Port | Adapters | Lives in |
|---|---|---|---|
| Time | `Clock` | system, fixed | `service-kit` |
| IDs | `IdGenerator` | UUIDv7, sequential (tests) | `service-kit` |
| Transactions | `TransactionRunner` | Prisma via nestjs-cls, in-memory | `service-kit` |
| Event publishing | `EventOutbox` | Prisma outbox, in-memory | `messaging` |
| Google sign-in | `OAuthProvider` (identity) | Google OAuth 2.0, fake provider for local/e2e | `identity` |
| Other services | e.g. `PlayerDirectory`, `SessionValidator` | gRPC client, in-memory | the calling service |
| Persistence | `<Aggregate>Repository` | Prisma, in-memory | the owning service |
| Portrait images | `PortraitStorage` (ADR-018) | Postgres blob table, in-memory; S3 later | `character` |
| Image processing | `ImageProcessor` | `sharp`, pass-through fake | `character` |

**Shared vs service-local:** put an adapter in `packages/service-kit` (or `messaging`) only when at least two services need the same port with the same meaning. Otherwise keep it in the service. Shared packages must not know any service's domain.

## In-memory adapters

- Every port that use-case tests need has an in-memory adapter, kept with the tests (`application/ports/__fakes__/` or `test/fakes/`), never wired in production modules.
- In-memory and real adapters pass the same **port contract test suite** (`backend-testing`), so fakes stay honest.
- A fake provider (e.g. `FakeOAuthProvider`) may be selectable by config for local development and e2e, but the config schema must refuse it when `NODE_ENV=production`.

## Checklist

- [ ] New env variables in the service's `env.ts` (shared ones in the catalogue) with a description; secrets marked and without defaults; compose `environment:` updated; `pnpm env:generate` run.
- [ ] No `process.env` outside config.
- [ ] Port justified (I/O, varies per environment, or needed as a fake).
- [ ] Dynamic module exports only the port; adapter chosen in the composition root via `forRootAsync`.
- [ ] External errors translated in the adapter.
- [ ] In-memory adapter + contract test suite run against both.
