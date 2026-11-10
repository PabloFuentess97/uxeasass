#!/usr/bin/env bash
# Compartido por backup y restore. Credenciales solo en el entorno del proceso.
WYWEB_NODE=/home/hermes/uxea-cloud/.tools/node-v24.22.2-linux-x64/bin/node
DATABASE_URL="$("$WYWEB_NODE" --env-file=/home/hermes/wyweb/.env -e 'if (!process.env.DATABASE_URL) process.exit(1); process.stdout.write(process.env.DATABASE_URL)')"
export DATABASE_URL
mapfile -d '' -t DB_FIELDS < <("$WYWEB_NODE" -e '
let u;
try { u = new URL(process.env.DATABASE_URL); } catch { process.exit(1); }
if (!["postgres:", "postgresql:"].includes(u.protocol)) process.exit(1);
for (const v of [decodeURIComponent(u.password), (() => { u.password = ""; return u.toString(); })()]) process.stdout.write(v + "\0");
')
[[ ${#DB_FIELDS[@]} -eq 2 ]] || { echo 'DATABASE_URL no válida' >&2; return 1; }
export PGPASSWORD="${DB_FIELDS[0]}"
DB_CONNECTION="${DB_FIELDS[1]}"
unset DATABASE_URL DB_FIELDS
