# Deploy to the NAS (TrueNAS SCALE)

Production is one TrueNAS Custom App, `meridian`, running `infra/compose/compose.yml` with images
from GHCR (ADR-009, ADR-012). It is reached at https://meridian.cyber-home.xyz: Cloudflare's
wildcard `*.cyber-home.xyz` goes through the NAS's existing tunnel to Traefik, which routes the
hostname to `edge` on host port 28080 (ADR-011).

## Layout on the NAS

```
/mnt/apps/meridian/              dataset apps/meridian
  compose.yml                    copy of infra/compose/compose.yml
  postgres/db-init.sh            copy of infra/compose/postgres/db-init.sh
  meridian.env                   secrets and settings, root only (chmod 600); a copy in Vaultwarden
  pgdata/                        dataset apps/meridian/pgdata: Postgres data
```

Traefik's route is in `/mnt/apps/traefik/config/dynamic-services.yml` (router and service
`meridian` → `http://192.168.88.222:28080`).

## meridian.env

Every variable `compose.yml` reads, described in the generated
[`infra/compose/meridian.env.example`](../../infra/compose/meridian.env.example):

| Variable | Value |
|---|---|
| `PUBLIC_ORIGIN` | `https://meridian.cyber-home.xyz` (no trailing slash) |
| `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET` | the production OAuth client ([google-sign-in.md](google-sign-in.md)); its redirect URI is `https://meridian.cyber-home.xyz/api/auth/google/callback` |
| `ADMIN_EMAIL` | the GM's Google email: gets every permission (ADR-019) |
| `POSTGRES_PASSWORD`, `IDENTITY_DB_PASSWORD`, `GAME_DB_PASSWORD` | each `openssl rand -hex 24` (hex: the role passwords go into URLs) |
| `MERIDIAN_IMAGE_TAG` | optional, default `main`; a `sha-<short>` tag pins a version (rollback) |

Changing a database password: edit `meridian.env` and redeploy. `db-init` sets the new password
before anything connects. Never change `POSTGRES_PASSWORD` after the first start: Postgres keeps
the superuser password it was created with, and `db-init` would no longer connect.

## First install

1. Datasets: `apps/meridian` and `apps/meridian/pgdata` (Datasets → Add Dataset, preset
   *Generic*).
2. Copy `compose.yml` and `postgres/db-init.sh` from `main` into `/mnt/apps/meridian/`, and
   write `meridian.env` there (`chmod 600`).
3. Images: the `main` tags are published when an image's code changes. For the first install,
   run the CI workflow by hand on `main` (Actions → CI → Run workflow), which publishes every
   image. The GHCR packages must be **public** (package settings → Change visibility), so the NAS
   pulls without credentials.
4. Apps → Discover Apps → ⋮ → Install via YAML, name `meridian`:

   ```yaml
   include:
     - path: /mnt/apps/meridian/compose.yml
       env_file: /mnt/apps/meridian/meridian.env
   ```

5. Wait until the app is *Running*: `postgres` → `db-init` → the migrate jobs → `identity`,
   `game` → `gateway` → `edge`. The one-shot jobs show as *Exited (0)*; that is expected.
6. Open https://meridian.cyber-home.xyz and sign in as `ADMIN_EMAIL`.

## Redeploy (update)

Merges to `main` publish new images; the NAS doesn't update by itself (ADR-012). Not during a
session:

- Apps → `meridian` → Update (or Stop, then Start with "pull images"). Every start re-runs
  `db-init` and the migrations, so nothing else is needed.
- If `compose.yml` or `db-init.sh` changed on `main`, copy them to `/mnt/apps/meridian/` first.
- Rollback: set `MERIDIAN_IMAGE_TAG=sha-<short>` (a commit on `main` whose images exist) and
  redeploy. Migrations only go forward, so roll back only to a version with the same schema.

## Check

- `curl -I https://meridian.cyber-home.xyz` → 200; `/api/me` → 401 when signed out.
- `docker ps --filter name=meridian` on the NAS shell: every service *healthy*.
- Logs: Apps → `meridian` → the container → Logs (or `docker logs ix-meridian-<service>-1`).
  Until the observability stack (#6), there is no Grafana.
