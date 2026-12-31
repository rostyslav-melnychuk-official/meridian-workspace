# Design

## Context

- `apps/web` already formats every UI text through `react-intl` with one catalogue (`src/shared/i18n/messages/en.json`, about 210 keys). Hooks and Zod schemas return message IDs, `ApiError.code` maps to `error.<CODE>`, and `MessageId` is type-checked. ADR-006 planned for a second catalogue.
- `packages/ui` takes texts as plain strings and needs no change. Its fonts already cover Ukrainian.
- Backends return stable error codes, not sentences. The exceptions are `PERMISSIONS[...].description` (English, shown on the Account and Users screens) and the ping message.
- `contentLang()` returns `uk` for Cyrillic and `undefined` otherwise, which assumes an English page.
- System tests run with `locale: 'en-US'`, so they keep passing unchanged.

## Goals / Non-Goals

**Goals:** two complete catalogues that cannot drift apart; no backend, contract or database change.

**Non-Goals:** a translation service or platform; server-side rendering of text; an account preference.

## Decisions

**1. Keep `react-intl`; add `uk.json`.** It is already in use and ICU covers Ukrainian plurals (`one`, `few`, `many`, `other`). Switching to i18next would rewrite every component for no gain.

**2. Web only; the backend stays language-neutral.** Services keep returning codes and data. Alternative: store the preference in `identity` (column, RPC, `/api/me`). Rejected for now: nothing server-side produces text, so it would have no real job. It can be added later without changing the catalogues, with the device choice as the fallback for signed-out visitors.

**3. Language state in `shared/i18n`.** A pure `resolveLanguage(stored, navigator.languages)`; `AppIntlProvider` holds the choice in state, stores it in `localStorage` (`meridian.language`, read and write wrapped in try/catch, unknown values ignored) and sets `document.documentElement.lang`. The provider is not keyed by language, so switching re-renders without remounting and forms keep their input. `APP_LOCALE` is replaced by a `useLanguage()` hook.

**4. Both catalogues bundled.** About 10 KB each before compression; no loading state and an instant switch. Lazy loading can come if catalogues grow large.

**5. Completeness is checked by the build.** `en.json` stays the source of `MessageId`. `uk.json` is typed `Record<MessageId, string>`, so a missing key fails `typecheck`. A unit test (with `@formatjs/icu-messageformat-parser`, dev dependency) checks: no extra keys, no empty texts, the same arguments in both, and `one`/`few`/`many`/`other` in every Ukrainian plural.

**6. Permission descriptions become messages** `permission.<name>`, checked by type against `Permission`. The catalogue's `description` stays as developer documentation. Alternative: a `description` per language in `packages/permissions`; rejected because translations belong to the web catalogues.

**7. Switch in the header.** One compact button ("EN" / "УКР") using the kit's `Button`, with an accessible name written in the target language and marked with its `lang`. It is in `RootLayout`, outside the account menu, so signed-out visitors have it. A dropdown is unnecessary for two languages.

**8. `contentLang()` returns `en` for Latin script**, `uk` for Cyrillic, `undefined` when there are no letters.

**9. Writing rules for Ukrainian.** Avoid gendered past tense and adjectives about the user; put interpolated names where they need no declension (after a colon or in quotes); use the apostrophe `ʼ`.

**Glossary** (from the paper sheet where it has the word):

| English | Ukrainian |
|---|---|
| Hero name / Real name | Геройське імʼя / Справжнє імʼя |
| Brawler, Stuntman, Tactician, Symbol | Таран, Трюкач, Тактик, Символ |
| Power reserve | Резерв сили |
| Levels 1–4 (title and line) | as printed on the paper sheet |
| Levels 0 and 5 (not on paper) | Свіжі сили / Поза боєм |
| Origin, Abilities, Limitations | Походження, Здібності, Обмеження |
| Signature moves | Коронні прийоми |
| Allies and enemies | Союзники і вороги |
| Hero Registry | Реєстр героїв |
| GM / Player / Campaign | Майстер / Гравець / Кампанія |

## Technical impact

- Affected: `apps/web`, `apps/e2e`, docs and skills. No services, `proto/`, `api-schemas` shapes, database or env changes; no new RPCs, events, endpoints or ports; nothing breaking.
- New data: the language choice, owned by the browser.
- Error mapping: no new refusals, codes or permissions. Each existing `error.<CODE>` gets a Ukrainian text.
- Skills: `frontend-architecture`, `frontend-ui-kit`, `frontend-testing`, `e2e-testing`.
- New screens: none. The header switch is used on phones at the table.
- ADR: update ADR-006 (two catalogues, device preference, language-neutral backend).

## Risks / Trade-offs

- [Ukrainian strings are longer and can crowd the header at 360 px] → check every screen in the browser and in the phone e2e project; the header already wraps.
- [Machine-drafted Ukrainian reads unnaturally] → the GM reviews `uk.json` before merge.
- [`delete-campaign` follows this change and adds new texts] → it ships them in both languages; the typecheck fails until it does.
- [The ping reply stays English] → accepted; it is a placeholder check, marked `lang="en"`.

## Migration Plan

A normal web deploy (`edge` image). No data migration. Rollback is the previous image; a stored choice is then ignored. Users with a Ukrainian browser see Ukrainian from the first visit after the deploy.
