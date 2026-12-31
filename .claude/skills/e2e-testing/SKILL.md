---
name: e2e-testing
description: System end-to-end tests for Meridian in apps/e2e with Playwright, against the full docker compose stack (edge, gateway, identity, character, activity, Postgres, Kafka). Covers the app layout, fake OAuth sign-in as test users, creating data per test through the public API, browser flows and API/SSE tests, phone (WebKit) and desktop (Chromium) projects, waiting for asynchronous Kafka results, the @smoke subset, must-have phase 1 flows, running locally and on GitHub Actions, and naming tests after OpenSpec scenarios. Use when writing or reviewing a user flow test, or when a change crosses services and needs proof end to end.
---

# System e2e tests (apps/e2e)

ADR-017. These tests prove the whole system works together: browser → `edge` → `gateway` → gRPC services → outbox → Kafka → `activity` → SSE. Rules are tested lower down (`backend-testing`, `frontend-testing`); here, test flows and wiring.

> `apps/e2e` exists with the walking-skeleton tests in `tests/system/`: `ping.api.spec.ts`, `edge.api.spec.ts` (headers, caching) and the `@smoke` browser test `home.spec.ts`. `fixtures/` and the phase 1 flows below are the target shape. When the real code differs, follow the code and update this skill.

## Layout

```
apps/e2e/
  playwright.config.ts        projects, baseURL (E2E_BASE_URL, default http://localhost:8080), reporters, retries
  global-setup.ts             fails fast with the start command when edge isn't reachable
  fixtures/
    auth.ts                   signIn(page | request, 'gm' | 'player1' | 'player2') via the fake OAuth provider
    api.ts                    typed helpers over the public REST API (createSheet, assignSheet…), using @meridian/api-schemas
    data.ts                   unique names per test (e.g. `Чемпіон ${testId}`)
  tests/
    <capability>/             one folder per OpenSpec capability
      *.spec.ts               browser flows
      *.api.spec.ts           API-only tests (Playwright `request`, SSE)
```

## The stack

- `pnpm stack --profile e2e up -d --build --wait` from the repo root (`infra/compose/compose.dev.yml`): the service images built from the checkout plus Postgres, Kafka and otel-lgtm, with `identity` running the **fake OAuth provider** once it exists (`backend-infra-adapter`; refused when `NODE_ENV=production`). Traces of a test run are in Grafana on http://localhost:3001.
- Tests talk only to `edge` (`baseURL`, e.g. `http://localhost:8080`), like a real browser. Never call services, Postgres or Kafka directly.
- Test users (`admin`, `gm`, `player1`, `player2`) are created on first sign-in through the fake provider. `ADMIN_EMAIL` in the e2e env makes `admin` the admin (every permission, including `identity.permission.manage`); the `gm` fixture is granted `game.campaign.create` by `admin` through the public API (ADR-019). Everything else a GM or player may do comes from campaign membership and sheet assignment, set up per test through the public API (ADR-020).

## Writing tests

- **Data per test.** Each test creates what it needs through the public API as the right user, with unique names. No shared fixtures between tests, no database resets, no test-only endpoints. Tests run in parallel.
- **Browser flows** select by role, label and visible text; `data-testid` only when nothing accessible fits.
- **Language:** the suite runs with an `en-US` browser, so flows assert English texts. Ukrainian flows live in `tests/localization/` with `test.use({ locale: 'uk-UA' })`.
- **API tests** use Playwright `request` for REST rules and errors (status, problem+json `code`) and to read the SSE stream, when a browser adds nothing.
- **Asynchronous results** (anything through Kafka: history, live table) are awaited with auto-retrying assertions (`await expect(locator).toHaveText(…)`) or `expect.poll(…)`. Never `waitForTimeout`.
- Two users at once (GM watching live while a player edits): two browser contexts in one test.
- Vault/player text in test data is Ukrainian, so layout and `lang` handling are exercised.

## Projects

| Project | Device | Use for |
|---|---|---|
| `phone` | WebKit, iPhone-size viewport | Table flows: players editing sheets, GM's live table view |
| `desktop` | Chromium, 1280 px | GM screens: creating and assigning sheets, history |
| `api` | no browser | `*.api.spec.ts` |

Files decide the project: `*.api.spec.ts` run only in `api`; other specs run in `phone` and `desktop` (narrow with `test.skip(({ isMobile }) => …)` when a flow belongs to one device). Don't run every test on every device. Install the browsers once locally with `pnpm --filter @meridian/e2e exec playwright install webkit chromium` (CI does it with `--with-deps` in the `e2e` job). Browser tests fail on console errors and page errors where it matters (the `@smoke` home test does), which catches Content Security Policy violations from `edge`.

## What to cover

- Per spec requirement: **one successful flow** and **up to two failing flows** (validation error, server refusal, forbidden action).
- Must-have flows for phase 1: login and logout; GM creates and assigns a sheet; player edits their sheet; player is refused on someone else's sheet; the change appears in the sheet's history; GM's table view shows a player's change **live** (two contexts).
- **`@smoke`** (in the test title): the few flows that prove the stack is wired: sign in, edit a sheet, see it in history and live. Used for a quick check after deploys and as the first CI step.

## Running

- Locally: start the stack, then `pnpm test:system` (`playwright test` in `apps/e2e`), `pnpm test:system --grep @smoke`, `pnpm test:system --ui` to debug. The script is `test:system`, not `test`, so `turbo run test` never needs the stack.
- CI (ADR-012, job `e2e` in `.github/workflows/ci.yml`): every PR builds the images with `docker buildx bake` (layer cache in the Actions cache), starts the stack and runs the suite; nightly runs it on `main` (issue #8). On failure the HTML report, traces and the containers' logs are uploaded as artifacts (`trace: 'retain-on-failure'`). `retries: 2` in CI only; a test that needs retries locally is flaky and gets fixed. A new service image needs its bake target and cache `--set` lines added to that job.
- If the suite gets slow, shard it across jobs (`--shard=1/3`).

## Naming

Tests that prove an OpenSpec scenario are named `<capability> › <scenario title>`, exactly as in `openspec/specs/<capability>/spec.md`.

```ts
test('character-sheets › Player cannot edit a sheet assigned to someone else', async ({ page, api }) => { … });
```

## Checklist

- [ ] Flow tested here only if it crosses services or needs a real browser; rules are tested lower down.
- [ ] Data created per test through the public API, unique names, no shared state.
- [ ] Waits use auto-retrying assertions or `expect.poll`, never sleeps.
- [ ] Right project (phone for table flows, desktop for GM screens, api for API-only).
- [ ] One success + up to two failures per requirement; scenario names match the spec.
- [ ] `@smoke` updated if a new core flow was added.
