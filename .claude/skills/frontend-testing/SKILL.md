---
name: frontend-testing
description: Testing strategy for Meridian's web app. Covers Storybook story tests and local-only visual regression for the UI kit package, Vitest + Testing Library for form components, feature UI (snapshot per state + behaviour), hooks (renderHook with QueryClientProvider, stubbed fetch with json/problem helpers, live events), the renderInForm helper for forms, no unit tests for containers, where user-flow e2e lives (apps/e2e, see e2e-testing), and naming tests after the OpenSpec scenario they cover. Use when writing or reviewing tests in apps/web or deciding what kind of test a frontend change needs.
---

# Frontend testing

Read `frontend-architecture` first. The layers decide the test type, so nothing is tested twice.

| What | Test | Tool | Lives |
|---|---|---|---|
| UI kit | Stories as tests: render, interactions, axe accessibility; visual screenshots (local only) | Storybook Vitest addon, Playwright | `packages/ui` (below) |
| Form components | Label linked, hint shown, error shown and announced (`role="alert"`, `aria-invalid`), autocomplete/inputMode set | Vitest + Testing Library inside a real form | `src/shared/form/*.test.tsx` |
| Feature UI | **Snapshot per meaningful state** (loading, empty, error, filled) + **behaviour** (conditional rendering, callbacks fire with the right values) | Vitest + Testing Library | next to the component |
| Hooks | Mapping, error mapping, form submit, cache updates, optimistic rollback, live event handling | Vitest, `renderHook` + `QueryClientProvider` | next to the hook |
| `lib/` helpers | Plain unit tests | Vitest | next to the helper |
| Validation rules | Every rule and boundary, once | Vitest | `packages/api-schemas/src/*.test.ts` |
| Containers | **No unit tests** (wiring only, covered by e2e) | — | — |
| User flows | E2E in a real browser against the full stack | Playwright | `apps/e2e` (`e2e-testing` skill) |

## Naming: trace tests to OpenSpec scenarios

Specs live in `openspec/specs/<capability>/spec.md` as requirements with scenarios. Name tests after the scenario they prove:

```ts
test('character-sheets › Player edits a sheet assigned to them', async ({ page }) => { … });
test('character-sheets › Player cannot edit a sheet assigned to someone else', …);
```

- Format: `<capability> › <scenario title, exactly as in the spec>`.
- Every scenario in a spec has at least one test (e2e, or a unit/hook test when the behaviour is fully client-side). Searching the scenario title finds its tests.
- Tests that don't prove a scenario (snapshots, stories) are named by behaviour.

## Unit tests

- Feature UI renders with plain props through `renderUi` (`src/test/render.tsx`: the real catalogue in UTC, a `MemoryRouter`; a missing message ID fails the test). The language is English unless a test passes `{ language: 'uk' }` (also `renderInForm`); test Ukrainian where the spec asks for it, not every state twice. If a UI test needs a `QueryClientProvider`, the component is doing a hook's job.
- Tests are `*.test.ts(x)` next to the code, in jsdom; snapshots sit beside the test (`*.test.tsx.snap`).
- One small snapshot per visible state; review snapshot diffs in PRs like code.
- Test behaviour by role/label, act with `userEvent`, assert on visible text or on callback props (`vi.fn()`).
- Vault content in fixtures is real Ukrainian text (e.g. `Чемпіон`), so layout and `lang` handling are exercised.

## Testing forms

| What | Where | Checks |
|---|---|---|
| Validation rules | `packages/api-schemas` tests | Every rule and boundary value, once (covers web and gateway) |
| Form components | `src/shared/form/*.test.tsx` | Label, hint, announced error, autocomplete, inputMode |
| Feature form UI | `features/<area>/ui/*.test.tsx` via `renderInForm` | Snapshot; right fields present; typed values submitted; **one** representative validation error shows and blocks submit; form error shown; button disabled while submitting |
| Form hook | `features/<area>/hooks/*.test.ts` | API gets the values; cache updated on success; each server error lands on the right field or on `formErrorId`; conflict handled |
| Whole flow | Playwright | Wiring, routing, server validation |

`renderInForm` (`src/test/render-in-form.tsx`) reproduces the hook's set-up: a real `useForm` with the schema's `zodResolver`, `FormProvider`, and a spy as the valid-submit handler:

```tsx
export function renderInForm<T extends FieldValues>(
  render: (props: { onSubmit: () => void }) => ReactElement,
  { schema, defaultValues }: { schema: ZodType<T>; defaultValues?: DefaultValues<T> },
) {
  const onValid = vi.fn();
  function Harness() {
    const form = useForm<T>({ resolver: zodResolver(schema), defaultValues });
    return <FormProvider {...form}>{render({ onSubmit: form.handleSubmit(onValid) })}</FormProvider>;
  }
  return { ...rtlRender(<TestIntlProvider><Harness /></TestIntlProvider>), onValid };
}
```

## Hook tests

- `renderHookWithClient` (`src/test/render.tsx`): `renderHook` with a fresh `QueryClient` per test (`retry: false`); mock `useNavigate` when the hook navigates.
- Stub `fetch` with the shared helpers in `src/test/http.ts`: `stubFetch(...responses)` with `json(status, body)` and `problem(status, code, extras?)` (anything that isn't a `Response` is thrown, like a network failure). Response bodies must satisfy the api-schemas (build them with typed fixture builders, so a schema change breaks the fixtures, not production).
- Optimistic updates: assert the cache changes immediately and rolls back on error.
- Live updates: use a fake `EventSource` (`src/test/fake-event-source.ts`) to emit events; assert the cache is updated, stale versions are ignored, and reconnect invalidates.

## MSW (local development only)

- `src/test/msw/handlers.ts` mocks the gateway from api-schemas fixtures (`src/test/fixtures.ts`), so screens can be built with `pnpm --filter @meridian/web dev:mock` without running the backend. MSW's Vite plugin (`msw/vite`) is added only in `mock` mode and serves the worker script itself; nothing MSW reaches a build.
- Not used by e2e; e2e always hits the real stack.

## E2E

User flows are tested in `apps/e2e` against the full compose stack, not inside `apps/web`. See the `e2e-testing` skill (flows to cover, phone and desktop projects, fake OAuth users, data per test).

## UI kit (`packages/ui`)

- **Story tests:** every story is a test (Storybook Vitest addon, real Chromium): it renders, its `play` function passes, and the axe accessibility check passes (`a11y: { test: 'error' }` in `.storybook/preview.tsx`). Runs in `turbo test`, locally and on PRs (CI installs Chromium first; locally run `pnpm --filter @meridian/ui exec playwright install chromium` once). These replace jsdom accessibility smoke tests for kit components.
  - Elements that animate in (Dialog's stamp, toasts) start transparent: assert visibility inside `waitFor`.
  - A new third-party dependency of the kit goes into `optimizeDeps.include` in `packages/ui/vitest.config.ts`; otherwise Vite discovers it mid-run, reloads, and the run fails on a cold cache (as in CI).
- **Visual regression, local only:** `pnpm --filter @meridian/ui test:visual` builds Storybook (`storybook build --test`) and runs Playwright `toHaveScreenshot` on every story at 360 px and 1280 px, inside the official Playwright Docker image pinned to the same version as `@playwright/test` (`visual/run.sh`; so fonts render the same on macOS and Linux). Each screenshot waits until the story's `play` function has finished and the fonts have loaded. Comparison is strict (no pixel tolerance), because the pinned image renders deterministically. Baselines live in `packages/ui/visual/__screenshots__/` and are committed. Run it whenever you change the kit or its tokens; for intended changes run `test:visual:update` and commit the new PNGs so the PR shows the difference. The report is `packages/ui/playwright-report/visual/index.html`. Tag a story `!visual` to leave it out. Not run in CI.
- Disable animations and use self-hosted fonts only, so screenshots are stable.

## Checklist

- [ ] Each layer tested for its own job; containers not unit-tested.
- [ ] Feature UI: snapshot per state + behaviour; no QueryClient needed.
- [ ] Hooks: mapping, errors, cache, optimistic rollback, live events covered.
- [ ] Fixtures satisfy api-schemas; vault text fixtures in Ukrainian.
- [ ] Every OpenSpec scenario touched has a test named `<capability> › <scenario>`.
- [ ] UI kit changes: stories and story tests updated; visual baselines checked locally.
- [ ] User flows covered in `apps/e2e` (`e2e-testing`).
