---
name: backend-gateway-endpoint
description: How to add or change a REST endpoint in Meridian's apps/gateway, the only backend the React app calls. Covers Zod request/response schemas in packages/api-schemas with nestjs-zod (validation + OpenAPI), session authentication via identity, forwarding the actor as gRPC metadata, calling services through gRPC client adapters, mapping proto ↔ API schemas, RFC 7807 problem+json errors, CSRF origin check, and SSE live endpoints. Use when the web app needs a new or changed /api route.
---

# Gateway REST endpoints

Read `backend-architecture` first (the gateway has no domain layer, see §3 there). Decisions: ADR-003, ADR-006, ADR-008 in `docs/architecture-decisions.md`.

The gateway is a **backend-for-frontend**: it shapes the API for the web app, authenticates the session, and calls services over gRPC. It **owns no data and holds no business rules**. Permission rules live in the owning service.

## 1. Schema first, in `packages/api-schemas`

```ts
// packages/api-schemas/src/sheets.ts
export const SheetStatsSchema = z.object({
  strength: z.number().int().min(0).max(10),
  // ...defined by the character sheet spec in openspec/
});

export const UpdateSheetStatsRequestSchema = z.object({ stats: SheetStatsSchema });
export const SheetResponseSchema = z.object({
  id: z.uuid(),
  name: z.string(),
  stats: SheetStatsSchema,
  updatedAt: z.iso.datetime(),
});
export type SheetResponse = z.infer<typeof SheetResponseSchema>;
```

- The web app imports these schemas for forms and response types, so this package is the REST contract. It depends only on `zod`.
- JSON fields are camelCase; times are ISO-8601 strings in UTC; ids are UUID strings.
- Changes must be backward compatible with the deployed web app (add optional fields; don't rename). The SPA and the gateway deploy separately.

## 2. Controller

```ts
// apps/gateway/src/modules/sheets/presentation/http/sheets.controller.ts
class UpdateSheetStatsDto extends createZodDto(UpdateSheetStatsRequestSchema) {}
class SheetResponseDto extends createZodDto(SheetResponseSchema) {}
class ProblemDto extends createZodDto(ProblemSchema) {}

@ApiTags('sheets')
@Controller('sheets')
@UseGuards(SessionGuard)                       // 401 if no valid session
export class SheetsController {
  constructor(private readonly characters: CharacterGateway) {}

  @Patch(':id/stats')
  @ZodResponse({ status: 200, type: SheetResponseDto })      // serializer + OpenAPI response
  @ApiResponse({ status: 403, type: ProblemDto })
  async updateStats(@Param('id', ParseUUIDPipe) id: string, @Body() body: UpdateSheetStatsDto, @CurrentActor() actor: Actor) {
    return this.characters.updateStats(actor, id, body.stats); // returns SheetResponse
  }
}
```

- Global `ZodValidationPipe` validates input; `@ZodResponse` (serializer interceptor) checks the response shape, and a response outside its schema is a 500. OpenAPI is generated from the same DTOs (`/api/docs`, JSON at `/api/docs-json`, outside production); give schemas an id with `.meta({ id: 'Sheet' })`, and expect `@ZodResponse` schemas to appear as `<id>_Output`.
- The controller calls one method on a **client adapter**: an abstract `<Service>Client` in `src/infrastructure/<service>/` (e.g. `IdentityClient`), implemented by `Grpc<Service>Client` and bound in `<Service>ClientModule`, which exports only the abstract class. The adapter:
  - sends the gRPC request with metadata `x-user-id` / `x-user-permissions` (comma-separated, ADR-019) from the `Actor`,
  - applies the timeout,
  - maps proto ↔ api-schema types (mappers next to the adapter).
- If an endpoint combines several services (e.g. sheet + player name), put the composition in a small application-layer query class, and run independent calls in parallel. Keep it read-only; writes go to exactly one owning service.
- Routes are resource-oriented under `/api`: `GET /api/sheets`, `GET /api/sheets/:id`, `PATCH /api/sheets/:id/stats`, `POST /api/sheets/:id/assignment`.

## 3. Authentication and CSRF

- `SessionGuard` reads the session cookie, calls `identity.ValidateSession` (cached in memory ~30 s), and attaches the `Actor`. No valid session → 401.
- Optional early refusal with `@RequirePermission('character.sheet.create')` (403 `PERMISSION_REQUIRED`); it's a shortcut, the owning service still checks. Never check roles. Data-dependent checks ("is this sheet assigned to you") stay in `character`. The `Actor`'s permissions come from `ValidateSession` (effective permissions: an admin gets the whole catalogue).
- State-changing methods (POST/PUT/PATCH/DELETE) pass an `Origin` check against the configured public origin. The cookie is `httpOnly`, `Secure`, `SameSite=Lax`.
- OAuth routes `/api/auth/google` and `/api/auth/google/callback` are proxied to `identity`'s HTTP port; the gateway sets and clears the cookie.

## 4. Errors: problem+json

One global exception filter (`src/presentation/http/problem-details.filter.ts`, mapping in `problem-details.ts`) turns everything into RFC 9457 problem details:

```json
{ "type": "https://meridian/errors/sheet-not-assigned-to-player", "title": "Forbidden", "status": 403,
  "code": "SHEET_NOT_ASSIGNED_TO_PLAYER", "detail": "...", "correlationId": "<trace_id>" }
```

- gRPC status → HTTP status per the table in `backend-architecture` §6; `code` comes from metadata `meridian-error-code`.
- Zod validation errors → 400 with `code: "VALIDATION_FAILED"` and an `errors` list of field paths.
- `UNAVAILABLE` / timeout from a service → 503 with `code: "SERVICE_UNAVAILABLE"`. Unknown → 500, logged with stack; never leak internal messages.
- Every response carries `X-Request-Id` = trace id; the web app shows it in error reports.
- 5xx responses never carry internal messages (a failed response schema, a service's `INTERNAL`).

## 5. Live endpoints (SSE)

- Under `/api/live/*`, using Nest `@Sse()`. The handler opens a gRPC **server stream** from `activity` and maps each message to an SSE event (`event: sheet-updated`, JSON data matching an api-schema).
- Authenticate before opening the stream; close the gRPC stream when the client disconnects.
- Send a heartbeat comment every ~20 s so proxies keep the connection open. Caddy must not buffer `/api/live/*`.

## Checklist

- [ ] Request and response schemas in `packages/api-schemas`, backward compatible.
- [ ] Controller: guard → validated DTO → one adapter or query call. No business rules.
- [ ] Actor forwarded as gRPC metadata; permissions left to the owning service.
- [ ] Proto ↔ api-schema mapping in the adapter; proto types never reach controllers.
- [ ] Errors come out as problem+json with `code` and `correlationId`.
- [ ] State-changing route covered by the Origin check.
- [ ] e2e test through the HTTP layer with the client adapter faked (`createTestServiceApp`, `backend-testing`).
