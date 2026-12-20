---
name: frontend-ui-kit
description: Rules for Meridian's visual layer: the UI kit package packages/ui (@meridian/ui) built with shadcn/ui on Radix and Tailwind v4 design tokens, developed and documented in Storybook with story tests and local-only visual regression screenshots, themed as a comic book (bold ink outlines, hard offset shadows, halftone, display fonts, panel layouts), mobile-first for phones at the table, accessibility, and how to display Ukrainian vault content (lang="uk", Cyrillic-capable fonts). Use when adding or restyling a component, choosing colors, fonts or spacing, building a screen layout, or adding a shadcn component.
---

# UI kit and the comic-book look

Read `frontend-architecture` first. The UI kit is the bottom layer: generic, accessible, no Meridian domain words. It lives in its own package (ADR-006).

## Package

```
packages/ui/
  src/
    components/button.tsx (+ button.stories.tsx)   one file per component, stories next to it
    lib/cn.ts                                       cn() and small helpers used only by the kit
    theme.css                                       Tailwind v4 @theme tokens, fonts, halftone utilities
    index.ts                                        public exports
    docs/tokens.mdx                                 Storybook page documenting the tokens
  .storybook/                                       Storybook (Vite builder), imports theme.css
  visual/                                           Playwright visual tests + committed baselines
  components.json                                   shadcn CLI config (monorepo mode)
  package.json                                      name @meridian/ui; exports TS source (no build step)
```

- **Just-in-time package:** `exports` point at `src/*.ts(x)`; Vite in `apps/web` and Storybook compile it. No `dist/`, no separate build.
- `apps/web` imports components from `@meridian/ui` and the styles with `@import "@meridian/ui/theme.css";` plus `@source "../../../packages/ui/src";` in its main CSS, so Tailwind generates the kit's classes.
- **The kit knows nothing about the app:** no `react-intl`, no React Hook Form, no TanStack Query, no router, no imports from `apps/web`. Every text it shows (labels, visually hidden names) comes in as a plain `string` or `ReactNode` prop; the app formats message IDs before passing them.
- Form components bound to React Hook Form are not part of the kit; they stay in `apps/web/src/shared/form` and compose kit inputs.

## Base

- **shadcn/ui** components (added into `packages/ui/src/components` with the shadcn CLI in monorepo mode, then owned and restyled by us) on **Radix** primitives.
- **Tailwind v4**, CSS-first config: design tokens as CSS variables in `@theme` (`packages/ui/src/theme.css`). Components use tokens (`bg-panel`, `border-ink`, `shadow-pop`), never raw hex values or arbitrary values like `w-[37px]`.
- `cn()` + `class-variance-authority` for variants (`variant`, `size`), as shadcn does.
- **Storybook is the documentation:** stories with autodocs for each component's variants and states, and `docs/tokens.mdx` for the tokens. Update them when you add either.

## Comic-book design language (tokens)

| Token group | Direction |
|---|---|
| **Ink** | Near-black outline color; thick borders (2–3 px) on panels, buttons, inputs. |
| **Pop shadow** | Hard offset shadow with no blur (e.g. 4 px 4 px 0 ink). Pressed buttons move into their shadow. |
| **Palette** | A few saturated primaries (hero red, sky blue, signal yellow) on off-white "paper"; one neutral scale. Each color has a defined text-on color that meets WCAG AA contrast. |
| **Halftone** | Dot pattern as a CSS background utility for headers and empty states. Decorative only, never behind body text. |
| **Type** | A bold comic display face for headings, badges and the Registry; a highly readable sans for body text and forms. **Both must cover Cyrillic** (vault content is Ukrainian); check glyph coverage before choosing a font. Self-host fonts (no third-party font CDN). |
| **Panels** | Screens are built from bordered "panels" with gutters, like a comic page. Speech-bubble and caption-box styles for callouts and toasts. |
| **Motion** | Short, punchy (≤ 200 ms). Respect `prefers-reduced-motion`. |

Keep the comic style in tokens and UI kit components, so feature UI just composes `<Panel>`, `<Button variant="pop">`, `<Badge>` and inherits the look.

Light theme first. Dark theme only if tokens make it cheap; don't hand-style dark variants per component.

## Mobile-first, at the table

- Design for a ~360 px wide phone first, then enhance for desktop (`sm:`, `md:`, `lg:`).
- Touch targets ≥ 44 × 44 px. Steppers and primary actions within thumb reach (bottom of the screen on phones; sticky action bars are fine).
- No hover-only interactions; everything works by tap and by keyboard.
- Readable without zoom: body ≥ 16 px (also prevents iOS zoom on input focus).
- Skeletons for loading states, not spinners that shift layout.

## Accessibility

- Radix primitives give focus management and ARIA. Don't break them when restyling.
- Visible focus ring that fits the style (thick ink outline), never `outline: none` without a replacement.
- Color is never the only signal (rank up/down in the Registry also uses an arrow and text).
- Every interactive element has an accessible name. Icon-only buttons take a required `label: string` for a visually hidden label (the app passes already-translated text).
- Contrast AA minimum for text, including text on saturated colors and on halftone.

## Vault and player content

- Content from the vault or written by players (names, lore, abilities) is shown **as written**. It is passed in as plain strings, never as message IDs.
- Wrap it in an element with `lang="uk"` so screen readers and hyphenation use Ukrainian.
- Long Ukrainian words: allow wrapping (`overflow-wrap: anywhere` / `hyphens: auto`) so they don't break phone layouts.
- Never render content as HTML (`dangerouslySetInnerHTML`) unless it went through a sanitizer.

## Adding a component

1. Generic? (Could another app use it?) → UI kit. Domain-specific → the feature's `ui/` in `apps/web`.
2. Start from the shadcn component if one exists (`pnpm --filter @meridian/ui dlx shadcn@latest add <name>`), then restyle with tokens.
3. Add variants with `cva`, not boolean props per style.
4. Export it from `src/index.ts`.
5. Write stories: one per variant and meaningful state (default, disabled, invalid, loading, long Ukrainian text, 360 px). Add a `play` function for behaviour (keyboard, open/close). Story tests run axe on every story (`frontend-testing`).
6. Run the visual tests locally (`pnpm --filter @meridian/ui test:visual`). New component or intended change → update baselines (`test:visual:update`) and commit the PNGs with the change.

## Checklist

- [ ] Styling uses tokens only; no raw colors or arbitrary values.
- [ ] Comic look lives in the UI kit, not in feature components.
- [ ] Works at 360 px; touch targets ≥ 44 px; no hover-only actions.
- [ ] Focus visible, accessible names, AA contrast, reduced motion respected.
- [ ] Vault/player content shown as written, `lang="uk"`, wraps cleanly, never raw HTML.
- [ ] Fonts cover Cyrillic and are self-hosted.
- [ ] Kit imports nothing from the app, `react-intl` or React Hook Form; texts arrive as strings.
- [ ] Stories for every variant and state; story tests (incl. axe) pass; visual baselines updated locally if the look changed.
