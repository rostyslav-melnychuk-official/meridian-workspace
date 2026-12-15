# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Project

Meridian is a web app for the superhero TTRPG campaign "NEW HEROES - MERIDIAN", played online. It serves the campaign's lore wiki, session recaps, the in-world Hero Registry ranking, and digital character sheets. Users are the GM, players, and the public. Phone (at the table) and desktop are both primary targets. The visual style is comic book.

The repo is not scaffolded yet. Add build/test/lint commands here once `app/` and `wiki/` exist.

## Layout

```
app/     Next.js (App Router, React) + PostgreSQL + Auth.js (Google login)
wiki/    Quartz static site generated from the vault
specs/   OpenSpec specs and changes (spec-driven development)
vault →  symlink to the GM's live Obsidian vault (outside the repo)
```

## The vault

- `vault/` is the GM's real Obsidian vault. Treat it as read-only and do not edit, move, or create files in it unless explicitly asked.
- The vault is the source of truth for all lore. The app and wiki only read it.
- Content is in Ukrainian, including filenames (e.g. `heroes/Чемпіон.md`). The UI is in English and vault content is displayed as written, with no translation.
- Folders: `heroes`, `villains`, `npcs`, `characters` (player characters), `teams`, `organizations`, `locations`, `notes` (session recaps called issues, `Випуск N - <title>.md`), `Attachments` (images), and `_templates` (exclude from all output).
- Each note has YAML frontmatter with a `type` field: `hero`, `villain`, `npc`, `pc`, `team`, `organization`, `location`, `session`. `_templates/` shows the full field set for each type.
- Fields that drive features:
  - `rank` / `rank_prev`: Hero Registry position and previous position. Present on `hero`, `pc`, and `team`. The Registry is a single top list that shows rank movement.
  - `issue`, `date`, `heroes`: on `session` notes, for recaps.
  - `image`, `first_seen`, `status`, `affiliation`, `team`: wikilinks or values used to cross-link entities.
- Notes use Obsidian syntax: `[[wikilinks]]`, `[[Note|alias]]`, and image embeds like `![[Чемпіон - арт.jpg|300]]`.

## Visibility

Notes with `hidden: true` must be excluded from every output: wiki pages, search index, graph, backlinks, and app data. The GM reads everything in Obsidian, so there is no GM view of lore in the app. Logins exist for players editing their own character sheets, not to unlock lore.

Quartz's built-in drafts filter reads `draft`, not `hidden`, so the wiki needs a custom filter plugin. Exclude hidden content at build time, never only in the UI.

## Architecture

- **Wiki (`wiki/`):** Quartz builds the non-hidden vault into static HTML served at `/wiki` on the same domain as the app. Quartz `baseUrl` must include the `/wiki` path. Quartz emits extensionless links, so Next.js serves the build through a catch-all route that resolves `<path>.html` / `index.html`; files in Next's `public/` won't resolve those links.
- **App (`app/`):** a single Next.js app with no separate backend service. Route handlers and server actions are the backend. It reads vault frontmatter for the Registry and recaps and applies the same `hidden` rule. Character sheet state (4 stats plus free-text ability descriptions) lives in Postgres and is edited by players. The stat details are not decided yet; they will be defined in `specs/`.
- **Specs (`specs/`):** new features start as OpenSpec specs or changes before implementation.

## Build and deploy

- Everything is built locally on the GM's Mac, where the vault lives, and deployed with Docker Compose to a home server that already runs Docker and a reverse proxy.
- One multi-stage Dockerfile builds Quartz, then `next build`, into a single runtime image. Postgres runs as a separate compose service.
- Docker can't follow the `vault` symlink because it points outside the build context. Pass the vault through compose `build.additional_contexts` (named `vault`) and `COPY --from=vault` in the Dockerfile.
- The vault is baked into the image, so new notes reach the server by rebuilding and redeploying.
- Google OAuth redirect URIs need the public HTTPS domain in production and `localhost` in development.
