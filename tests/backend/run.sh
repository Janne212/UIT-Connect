#!/usr/bin/env bash
# Kiểm thử end-to-end các chức năng (tests/backend/flows.test.ts) mà không cần project Supabase:
#   PostgreSQL 15+ (có contrib unaccent) + PostgREST v12 (https://github.com/PostgREST/postgrest/releases)
# Cách chạy (từ gốc repo):
#   PGURL=postgres://postgres:<mật khẩu>@localhost:5432/postgres POSTGREST_BIN=/đường/dẫn/postgrest \
#   SEED=large bash tests/backend/run.sh
# Máy không cài psql / PostgREST: xem lệnh mẫu dùng Docker ở docs/MOI-TRUONG.md mục 5.
# SEED=none|demo|small|large: nạp bộ dữ liệu mock (supabase/seed/, xem docs/MOI-TRUONG.md mục 6) trước tài khoản thử.
# Không có file chạy PostgREST: đặt POSTGREST_DOCKER=1 để chạy image postgrest/postgrest:v12.2.12 (cần Docker).
set -euo pipefail
cd "$(dirname "$0")/../.."
: "${PGURL:?Đặt PGURL tới server PostgreSQL (quyền superuser)}"
: "${POSTGREST_BIN:=}"
if [ -z "$POSTGREST_BIN" ] && [ -z "${POSTGREST_DOCKER:-}" ]; then
  echo "Đặt POSTGREST_BIN tới file chạy PostgREST hoặc POSTGREST_DOCKER=1" >&2; exit 1
fi
SEED="${SEED:-none}"
# Máy không cài psql: PSQL_DOCKER=<tên container PostgreSQL có mount repo ở /repo> -> chạy psql trong container đó
# (khi đó PGURL là địa chỉ nhìn từ trong container, vd. postgres://postgres:postgres@localhost:5432/postgres)
if [ -n "${PSQL_DOCKER:-}" ]; then psql() { MSYS_NO_PATHCONV=1 docker exec -i -e PGOPTIONS -w /repo "$PSQL_DOCKER" psql "$@"; }; fi
DB=uitc_backend_test
TESTURL="${PGURL%/*}/$DB"
export TEST_JWT_SECRET="${TEST_JWT_SECRET:-uitc-local-test-secret-at-least-32-characters}"
export TEST_POSTGREST_URL="http://127.0.0.1:3010"

# REUSE_DB=1: dùng lại database của lần chạy trước (bỏ bước nạp migration + mock, chạy test nhiều lần)
if [ -z "${REUSE_DB:-}" ]; then
psql "$PGURL" -v ON_ERROR_STOP=1 -q -c "drop database if exists $DB" -c "create database $DB"
psql "$TESTURL" -v ON_ERROR_STOP=1 -q -f supabase/tests/local/00_supabase_stub.sql
for f in supabase/migrations/*.sql; do
  PGOPTIONS="-c client_min_messages=warning" psql "$TESTURL" -v ON_ERROR_STOP=1 -q --single-transaction -f "$f"
done
if [ "$SEED" != "none" ]; then
  echo "== mock data: $SEED"
  PGOPTIONS="-c client_min_messages=warning" psql "$TESTURL" -v ON_ERROR_STOP=1 -q -f supabase/seed/01_demo.sql
  if [ "$SEED" != "demo" ]; then
    PGOPTIONS="-c client_min_messages=warning" psql "$TESTURL" -v ON_ERROR_STOP=1 -q -f supabase/seed/02_bulk_lib.sql
    PGOPTIONS="-c client_min_messages=warning" psql "$TESTURL" -v ON_ERROR_STOP=1 -q -f "supabase/seed/03_$SEED.sql"
  fi
  psql "$TESTURL" -q -At -F ' ' -c "select 'posts', count(*) from public.\"Post\" union all select 'connections', count(*) from public.\"ConnectionRequest\""
fi
psql "$TESTURL" -v ON_ERROR_STOP=1 -q -f supabase/tests/local/10_test_accounts.sql
# Role "authenticator" giống Supabase: PostgREST đăng nhập bằng role này rồi chuyển sang anon/authenticated theo JWT
psql "$TESTURL" -v ON_ERROR_STOP=1 -q <<'SQL'
do $$ begin
  if not exists (select 1 from pg_roles where rolname = 'authenticator') then
    create role authenticator login noinherit password 'authenticator';
  end if;
end $$;
grant anon, authenticated, service_role to authenticator;
SQL
fi

HOSTPART="${PGURL#*@}"; HOSTPART="${HOSTPART%%/*}"
if [ -n "$POSTGREST_BIN" ]; then
  PGRST_DB_URI="postgres://authenticator:authenticator@${HOSTPART}/${DB}" \
  PGRST_DB_SCHEMAS=public PGRST_DB_ANON_ROLE=anon PGRST_JWT_SECRET="$TEST_JWT_SECRET" \
  PGRST_SERVER_PORT=3010 PGRST_SERVER_HOST=127.0.0.1 PGRST_LOG_LEVEL=warn \
    "$POSTGREST_BIN" > /tmp/uitc-postgrest.log 2>&1 &
  PGRST_PID=$!
  trap 'kill $PGRST_PID 2>/dev/null || true' EXIT
else
  # PostgREST chạy trong Docker: gọi PostgreSQL trên máy qua host.docker.internal (đổi bằng POSTGREST_DB_HOST)
  DBHOST="${POSTGREST_DB_HOST:-host.docker.internal:${HOSTPART##*:}}"
  docker rm -f uitc-postgrest >/dev/null 2>&1 || true
  docker run -d --name uitc-postgrest -p 3010:3010 --add-host=host.docker.internal:host-gateway \
    -e PGRST_DB_URI="postgres://authenticator:authenticator@${DBHOST}/${DB}" -e PGRST_DB_SCHEMAS=public \
    -e PGRST_DB_ANON_ROLE=anon -e PGRST_JWT_SECRET="$TEST_JWT_SECRET" -e PGRST_SERVER_PORT=3010 -e PGRST_LOG_LEVEL=warn \
    postgrest/postgrest:v12.2.12 >/dev/null
  trap 'docker rm -f uitc-postgrest >/dev/null 2>&1 || true' EXIT
fi
for _ in $(seq 1 120); do curl -sf -o /dev/null http://127.0.0.1:3010/ && break; sleep 0.5; done

# module có import 'server-only' (lớp nối) nạp được ngoài Next.js
npx tsx --require ./tests/backend/server-only-stub.cjs --test --test-reporter=spec tests/backend/flows.test.ts
