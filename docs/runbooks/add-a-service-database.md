# Add a service's database to an existing Postgres

`infra/compose/postgres/init-databases.sh` creates one database and one role per service, but only
on the **first start of an empty volume** (ADR-007). When a new service arrives (for example `game`,
ADR-020) on a stack whose `pgdata` volume already exists, create its database and role once by hand.

## Local development stack

Either start from an empty volume (this deletes all local data):

```sh
pnpm stack down -v
pnpm stack --profile full up -d --build
```

or keep your data and add the database:

```sh
docker compose -f infra/compose/compose.dev.yml exec -T postgres \
  psql -v ON_ERROR_STOP=1 -U postgres -d postgres <<'SQL'
CREATE ROLE game LOGIN PASSWORD 'game' CREATEDB;
CREATE DATABASE game OWNER game;
REVOKE ALL ON DATABASE game FROM PUBLIC;
SQL
```

`CREATEDB` is for `prisma migrate dev`'s shadow database, in development only. Then bring the
service up; its `<service>-migrate` job applies the migrations:

```sh
pnpm stack --profile full up -d --build
```

## Production (TrueNAS)

1. Add a strong password for the role to the app env (`GAME_DB_PASSWORD`) and to the service's
   `DATABASE_URL`.
2. Open a shell in the Postgres container and run the same SQL as above, with that password and
   **without** `CREATEDB`.
3. Add the service to `MERIDIAN_DATABASES`, so a rebuilt volume gets it too.
4. Deploy. The `<service>-migrate` job runs before the service starts.
5. Add the database to the nightly `pg_dump` (ADR-014) if it holds data that can't be rebuilt
   (`game` does).
