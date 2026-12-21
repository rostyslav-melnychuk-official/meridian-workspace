---
name: backend-grpc-endpoint
description: How to add or change synchronous service-to-service calls in Meridian with gRPC and Protobuf. Covers editing proto/ under Buf (lint, breaking checks, versioned packages), ts-proto code generation into @meridian/contracts, thin NestJS gRPC controllers, mapping proto ↔ domain, Actor from metadata, error → gRPC status mapping, and gRPC client adapters behind ports with timeouts. Use when adding an RPC, changing a .proto service or message, or making one service call another.
---

# gRPC endpoints and clients

Read `backend-architecture` first. Decisions: ADR-004 in `docs/architecture-decisions.md`.

**Use gRPC when the caller needs an answer now** (load a sheet, validate a session). If the caller only announces that something happened, publish an event instead (`backend-events`).

## 1. Change the contract in `proto/`

```
proto/
  buf.yaml  buf.gen.yaml
  meridian/
    identity/v1/identity_service.proto
    game/v1/campaign_service.proto
    game/v1/character_service.proto
    activity/v1/activity_service.proto
    events/v1/*.proto            # Kafka payloads (backend-events)
```

```proto
syntax = "proto3";
package meridian.game.v1;

service CharacterService {
  rpc GetSheet(GetSheetRequest) returns (GetSheetResponse);
  rpc UpdateSheetStats(UpdateSheetStatsRequest) returns (UpdateSheetStatsResponse);
}

message GetSheetRequest { string sheet_id = 1; }
message GetSheetResponse { Sheet sheet = 1; }
```

Rules (enforced by `buf lint` + `buf breaking --against main` in CI):
- One `Request` and one `Response` message per RPC, even if it is just a wrapper. It lets the contract grow without breaking.
- Fields are `snake_case`. Never renumber or reuse a field number; delete with `reserved`.
- **No breaking changes to a published `v1` package.** Add fields, add RPCs. A real break means a new `v2` package, served in parallel until callers move.
- Enums start with `<ENUM>_UNSPECIFIED = 0`.
- Use `google.protobuf.Timestamp` for times; ids are strings (UUIDs).
- Comment every RPC: what it does and which errors (`NOT_FOUND`, `PERMISSION_DENIED`…) it returns.

Run `pnpm buf:lint`, `pnpm buf:format`, `pnpm buf:breaking`, `pnpm buf:generate` from the repo root. The generated code in `packages/contracts` is not committed; Turbo regenerates it before builds. Import it by path under `meridian/`, e.g. `@meridian/contracts/game/v1/character_service`.

Nest loads `.proto` files at runtime. `@meridian/contracts` ships them: point servers and clients at `protoFile('meridian/<svc>/v1/<svc>_service.proto')` with `loader: { includeDirs: [protoRoot] }` (both from `@meridian/contracts`). A server keeps these options in `src/grpc-options.ts`, so `main.ts` and its entry-point test use the same ones, and connects with `app.connectMicroservice(options, { inheritAppConfig: true })` so the global error filter applies.

## 2. Serve it: a thin gRPC controller (presentation)

ts-proto with `nestJs=true` generates a `CharacterServiceController` interface and a `CharacterServiceControllerMethods()` decorator.

```ts
// modules/characters/presentation/grpc/characters.grpc-controller.ts
@Controller()
@CharacterServiceControllerMethods()
export class CharactersGrpcController implements CharacterServiceController {
  constructor(private readonly updateStats: UpdateSheetStatsUseCase) {}

  async updateSheetStats(req: UpdateSheetStatsRequest, metadata: Metadata): Promise<UpdateSheetStatsResponse> {
    const actor = actorFromMetadata(metadata);               // x-user-id / x-user-permissions → Actor
    const input = SheetGrpcMapper.toUpdateStatsInput(req);   // proto → domain, validates shape
    const sheet = await this.updateStats.execute({ actor, ...input });
    return { sheet: SheetGrpcMapper.toProto(sheet) };        // domain → proto
  }
}
```

- The controller does: build `Actor`, map and validate input, call **one** use case, map the result. Nothing else.
- Never trust the caller: validate input again here (Zod schema on the mapped input, or value-object constructors that throw `invalid` DomainErrors).
- Missing `x-user-id` on an RPC that needs a user → `UNAUTHENTICATED`. Internal-only RPCs (e.g. `ValidateSession` called by the gateway) document that they need no actor.
- Mappers live next to the controller (`presentation/grpc/*.mapper.ts`). Proto types never reach `application/` or `domain/`.

### Errors

A single gRPC exception filter, `GrpcExceptionFilter` from `@meridian/service-kit/grpc`, is registered globally (`{ provide: APP_FILTER, useClass: GrpcExceptionFilter }` in `AppModule`). It maps `DomainError.kind` to a gRPC status (table in `backend-architecture` §6), puts the message in `details` and the stable code in metadata `meridian-error-code`. Unknown errors become `INTERNAL` and are logged with the stack. Controllers don't catch errors.

## 3. Call another service: client adapter behind a port

The use case depends on a port in domain language. The gRPC client is infrastructure.

```ts
// application/ports/player-directory.ts
export abstract class PlayerDirectory {
  abstract findById(id: UserId): Promise<Player | null>;
}

// infrastructure/clients/grpc-player-directory.ts
@Injectable()
export class GrpcPlayerDirectory extends PlayerDirectory implements OnModuleInit {
  private client!: IdentityServiceClient;
  constructor(@Inject(IDENTITY_GRPC) private readonly grpc: ClientGrpc, private readonly cfg: GrpcClientConfig) { super(); }
  onModuleInit() { this.client = this.grpc.getService<IdentityServiceClient>(IDENTITY_SERVICE_NAME); }

  async findById(id: UserId): Promise<Player | null> {
    try {
      const res = await firstValueFrom(this.client.getUser({ userId: id.value }).pipe(timeout(this.cfg.timeoutMs)));
      return PlayerGrpcMapper.toDomain(res.user);
    } catch (err) {
      if (isGrpcStatus(err, status.NOT_FOUND)) return null;
      throw translateGrpcError(err); // UNAVAILABLE / timeout → a retryable application error
    }
  }
}
```

- Every call has a timeout (default 2 s, from config). Never wait forever.
- Forward caller metadata (`x-user-id`, `x-user-permissions`) when acting on behalf of a user. Trace context is propagated by OpenTelemetry automatically.
- Translate gRPC errors into domain/application errors. Use cases never see `ServiceError`.
- Before adding a call, ask whether a **local copy from events** is better (e.g. player names for listing sheets). Prefer events for data you read often and that changes rarely; prefer gRPC for data that must be current (session validity).
- Client connection settings (`url`, `package`, `protoPath`) come from config, registered in the module with `ClientsModule.registerAsync`.

## Checklist

- [ ] Contract change is additive in `v1` (or a new `v2`); `buf lint` and `buf breaking` pass.
- [ ] Request/Response wrappers; RPC comment lists the error statuses.
- [ ] Controller: actor → map/validate → one use case → map. No rules.
- [ ] Proto types stay in presentation/infrastructure mappers.
- [ ] Errors are DomainErrors; the global filter maps them.
- [ ] Client adapter behind a port, with timeout and error translation.
- [ ] Tests: controller mapping unit test; client adapter tested against a fake gRPC server or the real service in an e2e test (`backend-testing`).
