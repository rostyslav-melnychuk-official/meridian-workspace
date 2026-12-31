# Tasks

## 1. Language core

- [x] 1.1 Add `resolveLanguage`, the stored choice, `useLanguage()` and `<html lang>` to `shared/i18n` (design decision 3); unit tests named after the scenarios of "First visit follows the browser" and "The choice is remembered on the device" pass
- [x] 1.2 Let `TestIntlProvider` and `renderUi` take a language (default English); existing web tests pass with unchanged snapshots

## 2. Catalogues

- [x] 2.1 Add `uk.json` with every key, using the glossary and writing rules, typed `Record<MessageId, string>`; `pnpm --filter @meridian/web typecheck` passes
- [x] 2.2 Add the catalogue parity test (decision 5) and the "Ukrainian plural forms" test; they pass, and removing a plural branch makes them fail
- [x] 2.3 Replace shown permission descriptions with `permission.<name>` messages on the Account and Users screens; hook tests cover both languages ("Permissions in Ukrainian")

## 3. Screens

- [x] 3.1 Add the header switch (props-only UI, container, accessible name in the target language); tests for "Signed-out visitor switches" and "Switching keeps unsaved input" pass
- [x] 3.2 Change `contentLang()` (decision 8) and mark the ping reply `lang="en"`; tests for both "shown as written" scenarios pass and changed snapshots are reviewed
- [x] 3.3 Add Ukrainian tests for "Screen in Ukrainian", "Refusal in Ukrainian", "Form validation in Ukrainian" and "Time format"; they pass
- [ ] 3.4 Walk every screen in both languages at 360 px and on desktop with Playwright MCP (`dev:mock`); no sideways scrolling or cut-off action, screenshots of the Ukrainian screens attached to the PR

## 4. System tests

- [x] 4.1 Add `apps/e2e/tests/localization/` with `locale: 'uk-UA'`: first visit, switch and reload, sign-out, a player's sheet and "Ukrainian on a phone"; passes on the phone and desktop projects against the e2e stack
- [x] 4.2 Run the whole `pnpm test:system`; the existing English tests pass unchanged

## 5. Documentation

- [x] 5.1 Update ADR-006, `CLAUDE.md`, the `openspec/config.yaml` context line and the `frontend-architecture`, `frontend-ui-kit`, `frontend-testing` and `e2e-testing` skills (both catalogues required, writing rules, `lang` of content); `grep -rn "UI is English\|UI is in English\|single \*\*English\*\*"` finds nothing outdated
- [ ] 5.2 Have the GM review the Ukrainian texts and apply their corrections; `pnpm turbo run lint typecheck test build --affected` passes
