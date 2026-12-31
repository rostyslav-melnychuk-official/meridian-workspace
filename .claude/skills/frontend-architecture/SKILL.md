---
name: frontend-architecture
description: Core rules for any code in Meridian's React web app (apps/web). Covers the layers (UI kit, form components, feature UI, hooks, api, containers, routes), import direction, feature folder layout, props-only UI, logic-free containers, hooks that return view values, routing with lazy routes and role gates, react-intl message IDs, and the pre-PR checklist. Use before adding or changing a screen, component, hook, API call or route in apps/web. Other frontend-* skills build on this one.
---

# Frontend architecture (apps/web)

The web app is a React + TypeScript SPA built with Vite. It talks only to the gateway's REST API at `/api` (ADR-006 in `docs/architecture-decisions.md`). This skill is the core; task skills add detail:

| Task | Also read |
|---|---|
| API calls, server state, caching, live updates, session | `frontend-data` |
| A form | `frontend-forms` |
| Visual components, styling, comic theme, mobile layout, accessibility | `frontend-ui-kit` |
| Tests | `frontend-testing` |

> The skeleton exists (`app/`, `shared/{api,form,hooks,i18n,lib}`, `test/`, and the placeholder `features/home` calling `/api/ping`). Feature folders other than `home` are the target shape. When the real code differs, follow the code and update this skill.
>
> Commands: `pnpm --filter @meridian/web dev` (Vite on :5173, `/api` proxied to edge on :8080, so start the stack with `--profile full`), `dev:mock` (no backend: MSW), `test`, `build`. ESLint's `webApp()` preset enforces the import rules of §2.

## 1. Goal

UI has no data fetching and no business logic, so every component renders and tests from props alone.

- **UI kit**: generic, styled, accessible building blocks.
- **Form components**: UI kit inputs bound to the surrounding form by `name`.
- **Feature UI**: draws one part of a screen from props.
- **Hooks**: all integration logic: API, server state, mapping, forms, actions, navigation.
- **Containers**: call hooks, pass results to feature UI. Wiring only.

## 2. Layers and import direction

One way only: route → container → (hook, feature UI) → (api, form components → UI kit).

| Layer | Where | Responsibility | May import |
|---|---|---|---|
| **UI kit** | `packages/ui` (`@meridian/ui`) | Generic components (shadcn/ui on Radix, Tailwind tokens), built in Storybook. No Meridian domain words ("sheet", "hero"), no `react-intl`; texts arrive as strings. | Radix, Tailwind utilities, its own `lib/` (never `apps/web`) |
| **Form components** | `src/shared/form/` | `TextField`, `NumberStepperField`, `TextareaField`, `SelectField`…: label, input, hint, translated error. The only UI code that touches React Hook Form. | UI kit, React Hook Form, `react-intl` |
| **Feature UI** | `features/<area>/ui/` | One screen part. Props in, JSX and callbacks out. Purely visual state allowed (open/closed, active tab). | UI kit, form components, `react-intl`, `@meridian/api-schemas` **types only**, the feature's `lib/` |
| **Hooks** | `features/<area>/hooks/`, `src/shared/hooks/` | TanStack Query queries/mutations, mapping API data to view values, form state, error mapping, live updates, navigation after actions. | The feature's `api/`, `src/shared/api`, api-schemas, TanStack Query, React Hook Form, router hooks |
| **API** | `features/<area>/api/` | One function per endpoint via `apiRequest` with schemas from `@meridian/api-schemas`. No React. | `src/shared/api`, api-schemas |
| **Containers** | `features/<area>/containers/` | Call hooks, pass values to feature UI; wrap forms in `<FormProvider>`. No layout, no logic, no styling. | The feature's hooks and UI, `FormProvider` |
| **Routes** | `features/<area>/routes.tsx` | Lazy routes. The page lays out containers. Permission-gated routes use `<RequirePermission>`. | Containers, UI kit (page layout only) |

Rules:

- **Feature UI never** calls `apiRequest`, `useQuery`, `useMutation`, `useNavigate`, reads the session, opens an `EventSource`, or imports React Hook Form. Data and actions arrive as props; inputs are form components placed by `name`.
- **Containers never** hold logic. About to write an `if`, a `.map` over data or a computed value in a container? Move it into the hook.
- **Hooks never** return JSX. They return values and functions named for the UI (`sheet`, `isLoading`, `errorMessageId`, `onRetry`, `onStatChange`), not raw query objects.
- Features don't import from other features. Shared pieces move to `src/shared/` (UI used by two features goes to `src/shared/ui`, with the same rules as feature UI). A page may lay out another feature's container (the campaign page places the sheets feature's Characters panel through a slot prop); cache entries two features share hang off a common key prefix in `src/shared/api/query-scopes.ts` (`campaignScope`).
- Every UI text is a message ID formatted with `react-intl` (§5). Hooks return IDs, UI formats them. IDs are type-checked against the catalogue: hooks and props use the `MessageId` type from `src/shared/i18n`.
- **Vault content** (names, lore text, Ukrainian) is data, not a message: render it as written, never translate it or put it in the catalogue, and mark its `lang` with `contentLang()` (`frontend-ui-kit`). A name inserted into a message goes through `shared/ui/NamedMessage`, so it is marked too.
- **No permission rules in the UI.** The UI may hide a button the user can't use (from data the API returns, e.g. `canEdit`), but the gateway and services decide. Use the permissions from `useSession()` only to hide actions and gate routes; never derive access from anything else (there are no roles, ADR-019).

## 3. Layout

```
apps/web/
  src/
    app/                    # providers (QueryClient, IntlProvider, Router), root layout, error boundary
    shared/
      form/                 # form components, applyServerErrors / formLevelErrorId
      ui/                   # feature-free UI used by several features (ConfirmDialog); props only, like feature UI
      api/                  # client.ts (apiRequest), ApiError, live.ts (SSE helper)
      hooks/                # useSession, useLiveEvents, …
      i18n/                 # messages/{en,uk}.json, AppIntlProvider, useLanguage, MessageId type
      lib/                  # pure helpers
    features/
      auth/                 # login screen, session, logout
      sheets/               # sheet list, sheet view and edit (player + GM)
      assignments/          # GM assigns sheets to players
      history/              # change history of a sheet
      table/                # GM live table view
    test/                   # setup, TestIntlProvider, render (renderUi, renderHookWithClient), renderInForm,
                            # http (json, problem, stubFetch), fake-event-source, fixtures, msw/handlers
```

The UI kit is the `@meridian/ui` package (`packages/ui`, `frontend-ui-kit`). User-flow tests are in `apps/e2e` (`e2e-testing`).

One feature folder, organised by role:

```
features/sheets/
  api/sheets.api.ts              getSheet(), updateSheetStats()
  hooks/useSheet.ts (+ .test.ts) useQuery, maps the response to view values
  ui/SheetView.tsx (+ .test.tsx) props only
  containers/SheetViewContainer.tsx
  lib/stats.ts (+ .test.ts)      optional pure helpers
  routes.tsx
```

Name files after what they hold: `SheetView.tsx`, `useSheet.ts`, `SheetViewContainer.tsx`, `sheets.api.ts`.

## 4. Example

```ts
// api/sheets.api.ts
export const getSheet = (id: string) => apiRequest(routes.sheet(id), { schema: SheetResponseSchema });

// hooks/useSheet.ts
export function useSheet(id: string) {
  const query = useQuery({ queryKey: sheetKeys.detail(id), queryFn: () => getSheet(id) });
  return {
    isLoading: query.isPending,
    errorMessageId: toErrorMessageId(query.error),   // shared: ApiError.code → 'error.<code>'
    sheet: query.data && toSheetView(query.data),     // lib/ mapping to view values
    onRetry: () => query.refetch(),
  };
}

// ui/SheetView.tsx
export interface SheetViewProps { isLoading: boolean; errorMessageId: string | null; sheet?: SheetViewModel; onRetry: () => void }
export function SheetView({ isLoading, errorMessageId, sheet, onRetry }: SheetViewProps) { /* skeleton | alert | content */ }

// containers/SheetViewContainer.tsx
export function SheetViewContainer({ id }: { id: string }) {
  return <SheetView {...useSheet(id)} />;
}
```

## 5. Text and i18n

- `react-intl` with two catalogues, `src/shared/i18n/messages/en.json` and `uk.json` (ADR-006). **Every new text is added to both**: `en.json` defines `MessageId`, a key missing from `uk.json` fails the typecheck, and `catalogues.test.ts` checks arguments, empty texts and plural forms.
- The language is `useLanguage()`'s; never hard-code a locale. Components get it through `react-intl`, so switching re-renders without remounting.
- Ukrainian writing rules: no gendered past tense or adjectives about the user (address them as «ви»); put inserted names where they need no declension (after a colon or in quotes); the apostrophe is `ʼ`; every plural has `one`, `few`, `many` and `other`. Game terms are the paper sheet's words («Таран», «Резерв сили», «Коронні прийоми», GM is «Майстер»).
- Message IDs are dotted and scoped: `sheets.stats.title`, `error.SHEET_NOT_FOUND`, `validation.stat.range`.
- API errors map `ApiError.code` → `error.<CODE>` (codes are the backend's stable codes, upper snake case). Unknown codes fall back to `error.INTERNAL`.
- Zod schemas in `@meridian/api-schemas` use message IDs as their messages, so web and gateway validation show the same text.

## 6. Routing and access

- React Router (data mode). Every feature route is lazy (`lazy: () => import('./…')`).
- `<RequireSession>` wraps screens that need login; `<RequirePermission permission="game.campaign.create">` wraps screens that need a permission (names from `@meridian/permissions`, ADR-019). Both read `useSession()` (`frontend-data`) and redirect to the login screen or show `NotAllowedPage` (`app/`). There is no admin check: admin screens require their permission (the Users screen: `identity.permission.manage`). `useCan(permission)` hides actions; the owning service decides.
- Public screens (phase 2 lore, Registry, recaps) need no login.
- Login is a full-page navigation to `/api/auth/google`, not a fetch.

## 7. Checklist before a PR

- [ ] New screen parts split into api → hook → UI → container; the page only lays out containers.
- [ ] Feature UI takes props only: no API calls, queries, SSE, navigation or session reads.
- [ ] Containers hold no logic; hooks return view values and functions.
- [ ] Generic visuals come from `@meridian/ui` and follow `frontend-ui-kit`; texts passed to kit components are already formatted.
- [ ] Form inputs are form components placed by `name`; feature UI doesn't import React Hook Form (`frontend-forms`).
- [ ] All UI texts are message IDs, in both catalogues; errors map `ApiError.code` → `error.<CODE>`; vault content shown as written.
- [ ] Request/response shapes and validation come from `@meridian/api-schemas`.
- [ ] No permission logic beyond route gating and API-provided flags.
- [ ] Tests per `frontend-testing`, named after the OpenSpec scenario they cover.
- [ ] Routes lazy-loaded; permission-gated routes use `<RequirePermission>`.
