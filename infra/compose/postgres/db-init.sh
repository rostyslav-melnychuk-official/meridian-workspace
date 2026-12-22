#!/usr/bin/env bash
# The `db-init` one-shot job (ADR-007): runs on every `compose up`, after Postgres is healthy and
# before the `<service>-migrate` jobs. It brings the cluster to the wanted state and is safe to
# repeat, so a new service, a changed password or an empty volume needs no manual step:
#   - creates each service's role and database if missing; the role owns its database
#   - sets the role's password from <SERVICE>_DB_PASSWORD (so a rotated secret applies on restart)
#   - revokes CONNECT from PUBLIC, so a role can't open another service's database
# Roles and databases of services that left the list are never dropped.
#
#   PGHOST, PGUSER, PGPASSWORD  the Postgres superuser connection (libpq variables)
#   MERIDIAN_DATABASES          space-separated service names, e.g. "identity game activity"
#   <SERVICE>_DB_PASSWORD       password of that service's role, e.g. IDENTITY_DB_PASSWORD
#   MERIDIAN_DB_CREATEDB        "true" in development only: `prisma migrate dev` needs to create a
#                               shadow database. Never in production.
set -euo pipefail

createdb_attr="NOCREATEDB"
if [[ "${MERIDIAN_DB_CREATEDB:-false}" == "true" ]]; then createdb_attr="CREATEDB"; fi

for service in ${MERIDIAN_DATABASES:?set MERIDIAN_DATABASES}; do
  password_var="${service^^}_DB_PASSWORD"
  password="${!password_var:?set ${password_var}}"
  echo "db-init: role and database ${service}"
  # Passwords go in as psql variables, never on the command line or in the output.
  psql -v ON_ERROR_STOP=1 --quiet --dbname postgres \
    -v service="$service" -v password="$password" -v createdb="$createdb_attr" <<'SQL'
SELECT format('CREATE ROLE %I LOGIN', :'service')
  WHERE NOT EXISTS (SELECT FROM pg_roles WHERE rolname = :'service') \gexec
ALTER ROLE :"service" WITH LOGIN PASSWORD :'password' :createdb;
SELECT format('CREATE DATABASE %I OWNER %I', :'service', :'service')
  WHERE NOT EXISTS (SELECT FROM pg_database WHERE datname = :'service') \gexec
REVOKE ALL ON DATABASE :"service" FROM PUBLIC;
SQL
done

# Service roles have no business in the maintenance database either.
psql -v ON_ERROR_STOP=1 --quiet --dbname postgres -c 'REVOKE CONNECT ON DATABASE postgres FROM PUBLIC'
echo "db-init: done"
