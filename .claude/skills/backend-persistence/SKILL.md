---
name: backend-persistence
description: How Meridian backend services store data with PostgreSQL and Prisma. Covers one database per service, Prisma schema conventions (snake_case, timestamptz created_at/updated_at), migrations as one-shot jobs, repository adapters that map Prisma models to domain objects, and the TransactionRunner port backed by @nestjs-cls/transactional. Use when adding or changing a table, repository, migration, or anything that must commit atomically.
---

# Persistence: Postgres + Prisma

Read `backend-architecture` first. Decisions: ADR-007 in `docs/architecture-decisions.md`.

## Ownership

- One Postgres container, **one database and one role per service** (`identity`, `character`, `activity`, later `lore`). A service never connects to another service's database.
- Need another service's data? Call it via a port + gRPC adapter (`backend-grpc-endpoint`), or keep a local copy from its events (`backend-events`). Never a cross-database query.
- Only `identity` and `character` hold irreplaceable data. Read models (e.g. `activity`) must be rebuildable by replaying Kafka; don't put anything there that can't be rebuilt.

## Prisma setup per service

```
apps/<service>/prisma/
  schema.prisma
  migrations/
```

- The client is generated into the service (explicit `output`), never shared between services.
- `DATABASE_URL` comes from the service config, never read elsewhere.
- Prisma is imported **only** in `infrastructure/` (and the persistence module that provides the client).

### Schema conventions

```prisma
model CharacterSheet {
  id         String   @id @db.Uuid
  ownerId    String?  @map("owner_id") @db.Uuid
  name       String
  version    Int      @default(1)
  createdAt  DateTime @default(now()) @map("created_at") @db.Timestamptz(6)
  updatedAt  DateTime @updatedAt     @map("updated_at") @db.Timestamptz(6)

  @@map("character_sheet")
}
```

- Tables and columns in `snake_case` via `@@map` / `@map`; Prisma fields in camelCase.
- **Every table** has `created_at` and `updated_at` as `timestamptz` (UTC).
- IDs are UUIDs generated in the domain (UUIDv7 preferred, so they sort by time), not by the database. The domain needs the id before saving, e.g. to put it in an event.
- Aggregates that emit events have a `version` column (incremented on every change). Events carry it as `aggregate_version`; it also enables optimistic locking (`where: { id, version }`).
- Enum-like values: store as `text` with a check in the domain, unless Postgres enums clearly help. Changing Postgres enums needs migrations.
- Free-form data the service doesn't query (e.g. a sheet's ability descriptions) may be `Json`, validated by the domain on read.

### Migrations

- Create: `pnpm --filter <service> prisma migrate dev --name <what_changed>`.
- Review the generated SQL. Hand-edit when needed (data backfills, safe column renames).
- Production runs `prisma migrate deploy` as the one-shot `<service>-migrate` compose service (later a Kubernetes Job). **Never run migrations on service startup.**
- Migrations must be backward compatible with the previous service version for one release (expand → migrate → contract), because old and new instances overlap during deploys.

## Repository adapters

```ts
// infrastructure/persistence/prisma-sheet.repository.ts
@Injectable()
export class PrismaSheetRepository extends SheetRepository {
  constructor(private readonly txHost: TransactionHost<TransactionalAdapterPrisma<PrismaClient>>) {
    super();
  }

  async findById(id: SheetId): Promise<Sheet | null> {
    const row = await this.txHost.tx.characterSheet.findUnique({ where: { id: id.value } });
    return row ? SheetMapper.toDomain(row) : null;
  }

  async save(sheet: Sheet): Promise<void> {
    const data = SheetMapper.toPersistence(sheet);
    try {
      await this.txHost.tx.characterSheet.upsert({ where: { id: data.id }, create: data, update: data });
    } catch (err) {
      throw translatePrismaError(err); // P2002 → conflict DomainError, P2025 → not_found, etc.
    }
  }
}
```

- Always query through `txHost.tx`, so the adapter joins the open transaction when there is one and works standalone when there isn't.
- A mapper (`SheetMapper`) converts row ↔ domain object. Prisma types never leave the adapter.
- Translate Prisma errors in one helper. Use cases never see `PrismaClientKnownRequestError`.
- Repository methods reveal intent: `findAssignedTo(playerId)`, not `findMany(where)`.

## Transactions

The `TransactionRunner` port (from `@meridian/service-kit`) is what use cases see:

```ts
export abstract class TransactionRunner {
  abstract run<T>(work: () => Promise<T>): Promise<T>;
}
```

- Adapter: wraps `TransactionHost.withTransaction()` from `@nestjs-cls/transactional` with `TransactionalAdapterPrisma`. The open transaction lives in AsyncLocalStorage (CLS). A nested `run` joins the outer one.
- Use cases call `this.transactions.run(async () => { ... })`. They never see a Prisma client or `$transaction`.
- Do not use the `@Transactional()` decorator in application code: it ties use cases to the library. The port keeps them testable with `InMemoryTransactionRunner`, which just runs the callback.
- Keep transactions short. Never call another service over gRPC or wait on Kafka inside a transaction. Do remote calls before or after; the outbox (`backend-events`) handles "publish after commit".

```ts
await this.transactions.run(async () => {
  const sheet = await this.sheets.findById(input.sheetId) ?? throwNotFound(input.sheetId);
  const change = sheet.updateStats(input.actor, input.stats, this.clock.now());
  await this.sheets.save(sheet);
  await this.outbox.add(SheetEvents.updated(sheet, change)); // same transaction
});
```

## Checklist

- [ ] Table belongs to exactly one service's database.
- [ ] `snake_case` mapping, UUID id, `created_at` / `updated_at` `timestamptz`, `version` on event-emitting aggregates.
- [ ] Migration reviewed and backward compatible for one release.
- [ ] Prisma only in infrastructure; mapper in both directions; Prisma errors translated.
- [ ] Atomic work goes through `TransactionRunner`; no remote calls inside it.
- [ ] Adapter covered by an integration test with Testcontainers Postgres (`backend-testing`).
