---
name: backend-events
description: How Meridian services publish and consume Kafka events. Covers designing an event (past-tense fact, Protobuf payload in proto/meridian/events/v1, keyed by aggregate id, metadata envelope), the transactional outbox (EventOutbox port written in the same transaction, relay publishes after commit), consumers as thin presentation that call one use case, idempotency with processed_event, retries and <consumer>.dlq, ordering, replay, and trace propagation through headers. Use when a service must announce a change, react to another service's change, keep a local copy of another service's data, or add a topic.
---

# Kafka events

Read `backend-architecture` first. Decisions: ADR-005 in `docs/architecture-decisions.md` (topics, where Kafka is and isn't used).

**An event is a fact that already happened** (`SheetUpdated`), announced to whoever cares. The publisher doesn't know its consumers. If the caller needs an answer, use gRPC instead (`backend-grpc-endpoint`).

## 1. Design the event

```proto
// proto/meridian/events/v1/character_sheet_events.proto
syntax = "proto3";
package meridian.events.v1;

message EventMetadata {
  string event_id = 1;            // UUID, unique per event; consumers dedupe on it
  google.protobuf.Timestamp occurred_at = 2;
  string aggregate_id = 3;        // = Kafka key
  int64 aggregate_version = 4;    // version of the aggregate after this change
  string actor_id = 5;            // who caused it, empty for system
}

message SheetUpdated {
  EventMetadata meta = 1;
  repeated FieldChange changes = 2; // name, old value, new value
}
```

- Name: past tense, domain language (`SheetAssigned`, `UserRoleChanged`), not CRUD on tables.
- Payload: enough for typical consumers to act without calling back (e.g. old and new values). Don't dump the whole database row. Never include secrets, tokens or emails unless the consumer truly needs them.
- Topic per aggregate stream: `<service>.<aggregate>.v1` (`character.sheet.v1`). All event types of that aggregate share the topic, so their order per key is kept. The type is in header `event-type` (`meridian.events.v1.SheetUpdated`).
- **Key = aggregate id.** All events for one sheet go to one partition, in order.
- New topics are declared in `infra/compose/topics.yaml` (partitions, retention or compaction) and created by `kafka-init`. Never rely on auto-creation.
- Evolution: same rules as gRPC (`buf breaking`). Additive only in `v1`; a breaking change means a new `.v2` topic and message package, dual-published until consumers move.

## 2. Publish: the transactional outbox

Never write to the database and then to Kafka as two steps: a crash between them loses or invents events.

```ts
// application/ports/event-outbox.ts
export abstract class EventOutbox {
  abstract add(event: DomainEvent): Promise<void>;
}
```

- The domain aggregate records what happened; a domain-level factory (`SheetEvents.updated(sheet, change)`) builds a `DomainEvent` (plain TS: type, aggregate id, version, actor, payload in domain types).
- The use case calls `outbox.add(event)` **inside the same `TransactionRunner.run()`** as the state change.
- Adapter (`infrastructure/messaging/prisma-event-outbox.ts`): maps the domain event to the proto message (mapper in `infrastructure/messaging/`), serializes it, and inserts an `outbox_event` row through `txHost.tx`. It also stores the current trace context for the headers.
- The **relay** (from `@meridian/messaging`, started by the module) reads unpublished rows in `created_at` order, produces them with key and headers, then marks them `published_at`. One relay per service holds a Postgres advisory lock, so per-key order is kept even with several instances.
- Delivery is **at least once**. Consumers must handle duplicates.

```prisma
model OutboxEvent {
  id          String    @id @db.Uuid            // = event_id
  topic       String
  key         String
  eventType   String    @map("event_type")
  payload     Bytes
  headers     Json
  attempts    Int       @default(0)
  publishedAt DateTime? @map("published_at") @db.Timestamptz(6)
  createdAt   DateTime  @default(now()) @map("created_at") @db.Timestamptz(6)
  updatedAt   DateTime  @updatedAt @map("updated_at") @db.Timestamptz(6)
  @@index([publishedAt, createdAt])
  @@map("outbox_event")
}
```

## 3. Consume: a consumer is presentation

```ts
// modules/history/presentation/kafka/sheet-events.consumer.ts
@Injectable()
export class SheetEventsConsumer {
  constructor(private readonly recordChange: RecordSheetChangeUseCase) {}

  @EventHandler({ topic: 'character.sheet.v1', type: SheetUpdated })
  async onSheetUpdated(event: SheetUpdated): Promise<void> {
    await this.recordChange.execute(SheetEventMapper.toInput(event)); // proto → domain, one use case
  }
}
```

(`@EventHandler` is the target API of `@meridian/messaging`: it subscribes the service's consumer group, decodes by `event-type`, restores trace context, and wraps the call with idempotency and retries.)

- **Consumer group = service name** (`activity`, `character`). Every instance of a service shares the group.
- **Idempotency:** the use case's transaction also inserts `(consumer, event_id)` into `processed_event`. If it already exists, the handler skips. The effect and the dedupe record commit together.
- **Stale events:** for "latest state" copies (e.g. player names in `character`), apply an event only if `aggregate_version` is newer than what you store.
- **Offsets are committed after the handler's transaction commits.** A crash before commit means redelivery, which idempotency absorbs.
- **Failures:** retry with backoff a few times in process. Then publish the original message to `<consumer>.dlq` with headers `error-message`, `error-code`, `original-topic`, `original-offset`, and move on. Never block a partition forever. Validation failures (can't decode, missing fields) go straight to the DLQ.
- Unknown `event-type` on a topic you consume: ignore and commit (new event types are additive).
- Consumers must be **replayable**: resetting the group's offset to the beginning must rebuild the same state. No side effects that can't repeat (send notifications through an idempotent step).

## 4. Observability

- Trace context travels in the `traceparent` header (outbox stores it; relay sets it; consumer restores it). One trace shows request → outbox → Kafka → consumer.
- Metrics from `@meridian/messaging`: outbox backlog (unpublished rows, oldest age), consumer lag per group, handler duration and failures, DLQ count. Alerts in `infra/`.

## Checklist

- [ ] Event is a past-tense fact with `EventMetadata`; schema additive in `v1`.
- [ ] Topic declared in `topics.yaml`; key = aggregate id; `event-type` header.
- [ ] Published via `EventOutbox` inside the same transaction as the state change.
- [ ] Consumer is thin: decode → map → one use case.
- [ ] Idempotent via `processed_event`; version check for state copies.
- [ ] Retries then `<consumer>.dlq`; offsets committed after the transaction.
- [ ] Replaying the topic from the start gives the same result.
- [ ] Integration test with Testcontainers Kafka: published once per commit, nothing on rollback, duplicate delivery is a no-op, poison message lands in DLQ (`backend-testing`).
