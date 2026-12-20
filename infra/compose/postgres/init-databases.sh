#!/usr/bin/env bash
# Creates one database and one role per service on the first start of an empty volume (ADR-007).
# Each role owns its database and can't connect to any other service's database.
#
#   MERIDIAN_DATABASES       space-separated service names, e.g. "identity character activity"
#   <SERVICE>_DB_PASSWORD    password of that service's role, e.g. IDENTITY_DB_PASSWORD
#   MERIDIAN_DB_CREATEDB     "true" in development only: `prisma migrate dev` needs to create a
#                            shadow database. Never in production.
set -euo pipefail

createdb_attr="NOCREATEDB"
if [[ "${MERIDIAN_DB_CREATEDB:-false}" == "true" ]]; then createdb_attr="CREATEDB"; fi

for service in ${MERIDIAN_DATABASES:?set MERIDIAN_DATABASES}; do
  password_var="${service^^}_DB_PASSWORD"
  password="${!password_var:?set ${password_var}}"
  echo "meridian: creating database and role ${service}"
  psql -v ON_ERROR_STOP=1 --username "$POSTGRES_USER" --dbname "$POSTGRES_DB" \
    -v service="$service" -v password="$password" <<'SQL'
CREATE ROLE :"service" LOGIN PASSWORD :'password';
CREATE DATABASE :"service" OWNER :"service";
REVOKE ALL ON DATABASE :"service" FROM PUBLIC;
SQL
  psql -v ON_ERROR_STOP=1 --username "$POSTGRES_USER" --dbname "$POSTGRES_DB" \
    -c "ALTER ROLE \"${service}\" ${createdb_attr}"
done

# Service roles have no business in the maintenance database either.
psql -v ON_ERROR_STOP=1 --username "$POSTGRES_USER" --dbname "$POSTGRES_DB" \
  -c "REVOKE CONNECT ON DATABASE \"${POSTGRES_DB}\" FROM PUBLIC"
