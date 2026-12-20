---
name: frontend-data
description: How Meridian's web app talks to the gateway and manages server state. Covers the apiRequest client (same-origin cookies, Zod-parsed responses from @meridian/api-schemas, problem+json → ApiError with code and correlationId), TanStack Query key factories, queries and mutations in hooks, optimistic updates for quick edits at the table, 409 conflicts, the session (useSession, 401 handling, login/logout), and live updates over SSE (EventSource → query cache). Use when a feature needs data from /api, a mutation, the current user, or live updates.
---

# Data: API client, server state, live updates

Read `frontend-architecture` first. Backend side of the same contract: `backend-gateway-endpoint`.

## 1. The API client (`src/shared/api/`)

`apiRequest(route, { method?, body?, schema })`:

- `fetch` on the same origin with `credentials: 'same-origin'`; the session is an `httpOnly` cookie, so the browser never sees a token. No token storage, no `Authorization` header.
- JSON in and out. Sends `body` as JSON; parses the response with the given Zod `schema` from `@meridian/api-schemas`. A response that doesn't match the schema is a bug: throw `ApiError` with code `INVALID_RESPONSE` and log it.
- Non-2xx responses are `application/problem+json`. They become an `ApiError` with `status`, `code` (backend's stable code, e.g. `SHEET_NOT_ASSIGNED_TO_PLAYER`), `correlationId`, and `fieldErrors` for `VALIDATION_FAILED`.
- Network failure → `ApiError` with code `NETWORK_ERROR`. `503` → `SERVICE_UNAVAILABLE` (show "try again").
- Routes are built in one place (`routes.sheet(id)` → `/api/sheets/<id>`), never as string literals in features.
- Feature `api/` files are one function per endpoint and nothing else.

## 2. Queries and mutations (in hooks only)

- Query keys come from a factory per feature: `sheetKeys.all`, `sheetKeys.list(filters)`, `sheetKeys.detail(id)`, `sheetKeys.history(id)`. Never inline arrays.
- Defaults in `app/`: `retry` only for network errors and 503 (max 2), never for 4xx; `staleTime` ~30 s; refetch on window focus on (players come back to the tab at the table).
- Hooks map responses to **view values** in `lib/` helpers (pure, unit-tested). UI never sees the raw response if it needs shaping.
- After a mutation, update the cache with the returned entity (`setQueryData`) and invalidate the lists it affects.
- Error mapping uses one shared helper: `toErrorMessageId(error)` → `error.<CODE>` or null.

### Optimistic updates (quick edits at the table)

Stat steppers and similar one-tap edits must feel instant on a phone:

```ts
useMutation({
  mutationFn: (stats) => updateSheetStats(id, stats),
  onMutate: async (stats) => {
    await queryClient.cancelQueries({ queryKey: sheetKeys.detail(id) });
    const previous = queryClient.getQueryData(sheetKeys.detail(id));
    queryClient.setQueryData(sheetKeys.detail(id), (s) => s && { ...s, stats });
    return { previous };
  },
  onError: (_e, _v, ctx) => queryClient.setQueryData(sheetKeys.detail(id), ctx?.previous),
  onSettled: () => queryClient.invalidateQueries({ queryKey: sheetKeys.detail(id) }),
});
```

- Use optimistic updates only where the server almost always agrees (own sheet, simple value). Forms with validation wait for the server.
- `409` (`code` like `SHEET_VERSION_CONFLICT`: someone else changed it) → roll back, refetch, and show a short message. Never silently overwrite.
- Debounce rapid taps into one request (e.g. 300 ms), or queue them, so the server isn't hit per tap and order is kept.

## 3. Session

- `useSession()` (shared hook) queries `GET /api/me` → `{ user, permissions } | null` with key `['session']`. 401 means "not logged in", not an error.
- Any `ApiError` with status 401 from another request invalidates `['session']`; route guards then redirect to login and come back to the original URL afterwards.
- Login: navigate the page to `/api/auth/google?returnTo=<path>`. Logout: `POST /api/auth/logout`, then a full page load of the start page (`navigateToUrl('/')`), which forgets all in-memory data. Don't clear the cache and `navigate()` instead: the cache update renders before the router's transition, so `<RequireSession>` sees "signed out" on the old route and redirects to the sign-in screen.
- Don't put the session in a separate global store: the query cache is the store.

## 4. Live updates (SSE)

The GM's table view and an open sheet update live when someone else changes a sheet (ADR-005, `backend-gateway-endpoint` §5).

- One shared helper (`src/shared/api/live.ts`) opens `EventSource('/api/live/<stream>')`, parses each event's `data` with its api-schema, and hands typed events to a callback. Unknown event types are ignored.
- Feature hooks subscribe through `useLiveEvents(stream, handler)`, which opens the connection on mount and closes it on unmount. Containers mount these hooks; UI never touches them.
- The handler writes into the **query cache**, it doesn't keep its own state:
  - event carries the new state → `setQueryData(sheetKeys.detail(id), …)`;
  - event is only a hint → `invalidateQueries`.
- Ignore an event whose `version` is not newer than the cached one (it may be our own optimistic change coming back).
- `EventSource` reconnects by itself. On reconnect, invalidate the affected queries to catch up on anything missed while offline (phone screen locked, network switch).
- Show connection state only where it matters (a small "live" / "reconnecting" badge on the table view), returned by the hook as `liveStatus`.

## Checklist

- [ ] Endpoint functions use `apiRequest` with request/response schemas from api-schemas; routes from the route builder.
- [ ] Query keys from the feature's key factory.
- [ ] Hooks return view values; mapping in `lib/` with unit tests.
- [ ] Mutations update/invalidate the cache; 409 handled with rollback + message.
- [ ] Optimistic only for simple, near-certain edits; rapid taps debounced.
- [ ] 401 handled via the session; no tokens in the browser.
- [ ] Live events go into the query cache, with version check and catch-up on reconnect.
