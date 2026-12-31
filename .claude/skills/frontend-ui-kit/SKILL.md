---
name: frontend-ui-kit
description: Rules for Meridian's visual layer: the UI kit package packages/ui (@meridian/ui) built with shadcn/ui on Radix and Tailwind v4 design tokens, developed and documented in Storybook with story tests and local-only visual regression screenshots, themed as a punk-zine comic matching the campaign's paper character sheet (black spattered page, torn paper panels, red/blue/mustard accents, brush display type, label tags, halftone and doodles), mobile-first for phones at the table, accessibility, and how to display Ukrainian vault content (lang="uk", Cyrillic-capable fonts). Use when adding or restyling a component, choosing colors, fonts or spacing, building a screen layout, or adding a shadcn component.
---

# UI kit and the comic-book look

Read `frontend-architecture` first. The UI kit is the bottom layer: generic, accessible, no Meridian domain words. It lives in its own package (ADR-006).

## Package

```
packages/ui/
  src/
    components/button.tsx (+ button.stories.tsx)   one file per component, stories next to it
    lib/cn.ts                                       cn() and small helpers used only by the kit
    theme.css                                       Tailwind v4 @theme tokens, fonts, texture utilities
    index.ts                                        public exports
    docs/tokens.mdx                                 Storybook page documenting the tokens
  .storybook/                                       Storybook (Vite builder): main.ts, preview.tsx,
                                                    storybook.css (what an app's CSS does), decorators.tsx
  visual/                                           Playwright visual tests, run.sh, baselines in __screenshots__/
  vitest.config.ts                                  story tests (Storybook Vitest addon, Chromium)
  components.json                                   shadcn CLI config (monorepo mode)
  package.json                                      name @meridian/ui; exports TS source (no build step)
```

- **Inside the kit**, import with the package's subpath imports: `#components/button`, `#lib/cn` (`imports` in `package.json`). Stories import their component relatively (`./button`).
- **Commands:** `pnpm --filter @meridian/ui storybook` (http://localhost:6006), `… test` (story tests; run `pnpm --filter @meridian/ui exec playwright install chromium` once), `… test:visual` / `test:visual:update` (needs Docker).

- **Just-in-time package:** `exports` point at `src/*.ts(x)`; Vite in `apps/web` and Storybook compile it. No `dist/`, no separate build.
- `apps/web` imports components from `@meridian/ui` and the styles with `@import "@meridian/ui/theme.css";` plus `@source "../../../packages/ui/src";` in its main CSS, so Tailwind generates the kit's classes.
- **The kit knows nothing about the app:** no `react-intl`, no React Hook Form, no TanStack Query, no router, no imports from `apps/web`. Every text it shows (labels, visually hidden names) comes in as a plain `string` or `ReactNode` prop; the app formats message IDs before passing them.
- Form components bound to React Hook Form are not part of the kit; they stay in `apps/web/src/shared/form` and compose kit inputs.

## Base

- **shadcn/ui** components (added into `packages/ui/src/components` with the shadcn CLI in monorepo mode, then owned and restyled by us) on **Radix** primitives.
- **Tailwind v4**, CSS-first config: design tokens as CSS variables in `@theme` (`packages/ui/src/theme.css`). Components use tokens (`bg-panel`, `border-ink`, `shadow-pop`), never raw hex values or arbitrary values like `w-[37px]`.
- `cn()` + `class-variance-authority` for variants (`variant`, `size`), as shadcn does.
- **Storybook is the documentation:** stories with autodocs for each component's variants and states, and `docs/tokens.mdx` for the tokens. Update them when you add either.

## Design language: punk-zine comic (tokens)

**Reference:** the campaign's paper character sheet ("Реєстр героя", a PDF in the GM's vault; not in the repo). It isn't clean pop-art. It's a **gritty, collaged hero file**: torn paper cut-outs on a black, ink-spattered page, held on with tape and safety pins, with brush lettering and doodles. Match that mood. Don't copy the sheet's artwork pixel for pixel.

| Token group | Direction |
|---|---|
| **Surfaces** | `page`: ink black with grunge spatter (the app background on hero screens). `paper`: warm cream (≈ `#F3E5D8`) for cards and main content. `paper-aged`: khaki/olive (≈ `#D5D0B4`) for text panels such as origin, abilities and lists. `photo`: white with an ink frame for portraits. |
| **Ink** | Near-black (≈ `#0C0C0C`). Thick, slightly rough borders (2–3 px) on panels, inputs and stat cards. |
| **Accents** | `hero-red` (≈ `#CB3B30`, the main accent: titles, section banners, primary actions), `hero-blue` (≈ `#2D62A2`), `hero-yellow` (mustard, ≈ `#CF9F37`). Sampled from the sheet as starting values; tune them in Storybook. Each has a text-on color that meets WCAG AA (white on red and blue, ink on yellow). |
| **Torn paper** | Panels have torn or ragged edges: SVG `mask-image` or `border-image` on the panel, never on the text inside. One or two edge shapes reused, not unique art per panel. |
| **Label tags** | Field labels look like a black strip with white uppercase condensed text, slightly rotated (≤ 2°), like a punched label ("HERO NAME:"). Section headings are **brush-stroke banners**: red, or black for secondary, with white display text. |
| **Numbered markers** | A paint-stroke square in red, blue or yellow holding a big display numeral (the 1–4 track on the sheet). |
| **Lined paper inputs** | Multi-line text and lists sit on notebook rules. List bullets are ink or red dots. Inputs keep a clear visible boundary and focus ring; the rules are decoration. |
| **Pop shadow** | Hard offset shadow with no blur (e.g. 4 px 4 px 0 ink) on cards and buttons. Pressed buttons move into their shadow. |
| **Halftone & grunge** | Halftone dots (ink, and a red→blue fade) and spatter as decorative background utilities on the page and headers. **Never behind body text or inputs.** |
| **Doodles** | Stars, lightning bolts, scribbled X, crown, tape strips, safety pins: decorative SVG accents with `aria-hidden`. Use a few per screen, never inside controls. |
| **Type** | Three roles, all with **full Ukrainian coverage** (not just Russian Cyrillic: check `ґ Ґ є Є і І ї Ї ʼ` in the font files before adopting a font). **Display** (`font-display`): Sofia Sans Extra Condensed, heavy, uppercase and italic, for titles, banners, tags, stat names and big numbers. **Body** (`font-body`, the default): Rubik, for inputs and long text. **Hand** (`font-hand`): Caveat, for short flavour lines only (e.g. the reserve track captions). Self-hosted from `@fontsource-variable/*` packages, imported by `theme.css` (no third-party font CDN). No condensed brush face covers Ukrainian, so the brush feel comes from the `brush-stroke` / `paint-square` shapes behind display text. |
| **Rotation** | Small tilts (±1–2°) on tags, stickers, banners and the portrait frame give the collage feel. Never rotate inputs, body text or anything a finger has to hit precisely. |
| **Motion** | Short, punchy (≤ 200 ms): stamp-in, slight wobble. Respect `prefers-reduced-motion`. |

Keep the style in tokens and UI kit components, so feature UI composes `<Panel tone="paper-aged" edge="torn">`, `<LabelTag>`, `<Banner>`, `<NumberMarker>`, `<Doodle shape="star">` and inherits the look.

**Sheet pieces:** the character sheet is composed from `StatStrip` (four `StatTile`s in one frame, one row at any width), `PowerReserveCurrent` (the current level with its line and an action slot; `PowerReserveTrack` is the full 0–5 scale, for choosing), `PortraitFrame` (taped photo; empty and hidden from screen readers without an image), and `<Panel accent="red">` with `<Banner tone="ink-red">` for the one block that stands out (signature moves). `StatRow` is the one-line version of the stats, for lists. Level colours are shared through `lib/power-reserve-tone.ts`. Short notes use `<Textarea size="sm">`.

**Pop-ups on phones:** `DialogContent` is capped to the screen (`max-h-overlay`) and scrolls inside, so its actions can always be reached.

**One theme:** dark page, light paper cards. Text always sits on paper, never directly on the black page, except banners and tags designed for it.

**Surfaces in CSS:** `surface-page` is the black spattered page. Inside it the pop shadow turns cream and the focus ring mustard (through the `--pop-color` and `--focus-ring` variables), so buttons stay visible on black. Paper laid on the page (Panel, Dialog, toasts) adds `pop-ink` to switch both back to ink. Tailwind's default palette, fonts, shadows and radii are switched off in `@theme`, so only kit tokens compile.

**Texture utilities** (`theme.css`): `halftone`, `halftone-pop`, `spatter`, `torn-edge` (mask; torn panels take their shadow from a `drop-shadow-pop` wrapper because a mask cuts a box shadow away), `brush-stroke`, `paint-square`, `lined`, `focus-ring`. They are hand-made SVG data URIs, one shape each, reused everywhere.

**Phone performance:** textures are small tiled assets or CSS, not full-page images. Masks and blend modes are checked on a mid-range phone; if a texture costs smoothness, drop the texture, not the layout.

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
- The app's language is Ukrainian or English and content doesn't follow it. Vault content is Ukrainian: wrap it in an element with `lang="uk"` so screen readers and hyphenation use Ukrainian. Player-written content (character names, sheet texts) can be in any language: mark it with `contentLang()` (`apps/web`, `uk` for Cyrillic, `en` for Latin).
- Ukrainian UI texts run longer than English: check new layouts in both at 360 px.
- Long Ukrainian words: allow wrapping (`overflow-wrap: anywhere` / `hyphens: auto`) so they don't break phone layouts.
- Never render content as HTML (`dangerouslySetInnerHTML`) unless it went through a sanitizer.

## Adding a component

1. Generic? (Could another app use it?) → UI kit. Domain-specific → the feature's `ui/` in `apps/web`.
2. Start from the shadcn component if one exists (`pnpm --filter @meridian/ui dlx shadcn@latest add <name>`), then restyle with tokens. The CLI writes the `cn` import as `from "cn"` (it mishandles the `#lib/cn` alias): change it to `#lib/cn`. Replace any hard-coded English text (shadcn's "Close", sonner's "Notifications") with a required `string` prop.
3. Add variants with `cva`, not boolean props per style.
4. Export it from `src/index.ts`.
5. Write stories: one per variant and meaningful state (default, disabled, invalid, loading, long Ukrainian text, 360 px). Use the decorators in `.storybook/decorators.tsx` (`phone`, `onPage`, `longUkrainian`). Add a `play` function for behaviour (keyboard, open/close). Story tests run axe on every story (`frontend-testing`). The screenshot is taken after `play` finishes, so a story that should show an open dialog must not close it in `play`.
6. Run the visual tests locally (`pnpm --filter @meridian/ui test:visual`). New component or intended change → update baselines (`test:visual:update`) and commit the PNGs with the change.

## Checklist

- [ ] Styling uses tokens only; no raw colors or arbitrary values.
- [ ] Comic look lives in the UI kit, not in feature components.
- [ ] Works at 360 px; touch targets ≥ 44 px; no hover-only actions.
- [ ] Focus visible, accessible names, AA contrast, reduced motion respected.
- [ ] Vault/player content shown as written, marked with its `lang`, wraps cleanly, never raw HTML.
- [ ] Fonts cover Ukrainian (`ґ є і ї ʼ`), not only Cyrillic, and are self-hosted.
- [ ] Text sits on paper surfaces; textures, halftone and doodles are decorative (`aria-hidden`) and never behind text or inputs; no rotation on inputs.
- [ ] Kit imports nothing from the app, `react-intl` or React Hook Form; texts arrive as strings.
- [ ] Stories for every variant and state; story tests (incl. axe) pass; visual baselines updated locally if the look changed.
