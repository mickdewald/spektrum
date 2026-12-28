#!/bin/sh
set -eu
psql -v ON_ERROR_STOP=1 -U postgres -d postgres <<'SQL'
CREATE ROLE north LOGIN;
CREATE ROLE editor LOGIN;
CREATE ROLE south LOGIN;
CREATE ROLE no_access NOLOGIN;
SQL
psql -v ON_ERROR_STOP=1 -U postgres -d postgres -v north=north -v editor=editor -v south=south -v empty=no_access -f /opt/catalog.sql
# Only the three demo roles can connect from the shared Unix socket.
printf 'local postgres north,editor,south trust\nlocal all all peer\n' > "$PGDATA/pg_hba.conf"
