---
name: backend-infra-adapter
description: How to add configurable or swappable infrastructure to a Meridian backend service. Covers typed config from env (shared env catalogue in service-kit picked per service, Zod schemas with secret/description metadata, generated .env.example and docs/env.md, only place that reads process.env), NestJS dynamic modules with ConfigurableModuleBuilder and forRootAsync, exporting only ports, choosing adapters in the composition root, in-memory adapters for tests, and what belongs in @meridian/service-kit vs a service. Use when adding an external dependency (OAuth provider, clock, ID generator, HTTP API, storage), a new env variable, or a second implementation of an existing port.
---

# Infrastructure adapters and configuration

Read `backend-architecture` first (especially §4, when a port is justified).

## Configuration

ADR-014: a shared **env catalogue** in `@meridian/service-kit`, picked from **per service**. There is no global schema.

```ts
// packages/service-kit/src/env/catalogue.ts — each shared variable defined once, with envVar()
export const catalogue = {
  DATABASE_URL: envVar(z.url(), { description: "Postgres URL of this service's own database", secret: true }),
  KAFKA_BROKERS: envVar(z.string().min(1), { description: 'Comma-separated host:port list', example: 'kafka:9092' }),
  // …
};
// Groups: coreEnv + otelEnv (always included), databaseEnv, kafkaEnv, grpcServerEnv, grpcClientEnv('identity')

// apps/character/src/config/env.ts — the service picks what it uses and adds its own.
// Import from '@meridian/service-kit/env' (zod only): instrumentation.ts loads this file first.
export const characterEnv = defineServiceEnv('character', {
  ...databaseEnv, ...kafkaEnv, ...grpcServerEnv, ...grpcClientEnv('identity'),
  SHEET_HISTORY_LIMIT: envVar(z.coerce.number().int().positive().default(100), { description: '…' }),
});
```

- Declare every variable with `envVar(schema, { description, secret?, example? })`. Chain `.default()` / `.optional()` on the schema **before** passing it in. `envVar` refuses a secret with a default.
- Rules across variables (e.g. `GOOGLE_CLIENT_ID` and `GOOGLE_CLIENT_SECRET` required when `OAUTH_PROVIDER=google`, `fake` refused in production) go in `defineServiceEnv(name, shape, { check: (env) => problems })`: it runs after the schema and fails startup like a missing variable. An optional secret (`z.string().optional()`, `secret: true`) is fine; a secret with a default is not.
- `defineServiceEnv(name, shape)` always adds `coreEnv` (`NODE_ENV`, `LOG_LEVEL`, `HTTP_PORT`, `SHUTDOWN_TIMEOUT_MS`) and `otelEnv`. The name becomes the OpenTelemetry `service.name`.
- `bootstrapService` and `startTelemetry` parse it once at startup; invalid or missing values print one fatal JSON line naming the variables (never their values) and exit with code 1.
- Map the flat env to a typed, nested config provider in the root module (`AppModule.forRoot(env)` provides e.g. `CharacterConfig` with `cfg.database.url`, `cfg.grpc.identityUrl`). Inject it; **never read `process.env` anywhere else** (ESLint enforces it).
- A variable used by two or more services goes in the catalogue; a variable only one service uses stays in that service's `env.ts`. Never copy a catalogue entry into a service with a different type.
- Every variable has a `description`. Secrets are marked `secret: true`, have no default, and are redacted whenever config is logged (`redactEnv`) or shown in an error. Secrets come only from env (TrueNAS app env now, Kubernetes Secrets later), never from images.
- `docs/env.md` and `infra/compose/.env.example` are **generated** (`pnpm env:generate`); never edit them by hand. CI runs `pnpm env:check`.
- **Compose rules** (checked by `env:check`): a compose service named after an app sets every **required** variable under `environment:` (optional ones only when it overrides a default) and nothing its schema doesn't declare; no `env_file:`. Values the operator provides are written as `${NAME}` (e.g. `DATABASE_URL: ${IDENTITY_DATABASE_URL}`); `.env.example` lists exactly those, described by the schema variable they feed. A `${NAME}` used only by an infra container (e.g. `POSTGRES_PASSWORD`) is described in a top-level `x-meridian-env:` block of the compose file. A service receives only the variables it needs. Write a `${NAME}` as a whole value, not inside a longer string (`http://localhost:${PORT}/cb`): the generator attributes it to the variable whose value contains it.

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
