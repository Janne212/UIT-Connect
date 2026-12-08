#!/usr/bin/env bash
# Kiểm thử migration + RPC + RLS trên PostgreSQL 16 thường (không cần Docker/Supabase).
# Yêu cầu: psql kết nối được tới một server PostgreSQL 15+ có extension unaccent (gói contrib).
# Cách chạy (từ gốc repo):  PGURL=postgres://postgres@localhost:5432/postgres bash supabase/tests/local/run.sh
# Script tạo database tạm uitc_test, nạp stub Supabase, chạy các migration theo thứ tự rồi chạy bộ test.
# SEED=demo|small|large: nạp thêm bộ dữ liệu mock (supabase/seed/, xem docs/MOI-TRUONG.md mục 6) trước tài khoản thử,
# để chạy toàn bộ test trên database đã có dữ liệu. Mặc định SEED=none.
set -euo pipefail
cd "$(dirname "$0")/../../.."
PGURL="${PGURL:-postgres://postgres@localhost:5432/postgres}"
DB=uitc_test
TESTURL="${PGURL%/*}/$DB"

psql "$PGURL" -v ON_ERROR_STOP=1 -q -c "drop database if exists $DB" -c "create database $DB"
psql "$TESTURL" -v ON_ERROR_STOP=1 -q -f supabase/tests/local/00_supabase_stub.sql
for f in supabase/migrations/*.sql; do
  echo "== migration: $f"
  # mỗi file một giao dịch, giống Supabase CLI (bắt lỗi dùng giá trị enum mới trong cùng giao dịch)
  PGOPTIONS="-c client_min_messages=warning" psql "$TESTURL" -v ON_ERROR_STOP=1 -q --single-transaction -f "$f"
done
SEED="${SEED:-none}"
if [ "$SEED" != "none" ]; then
  echo "== mock data: $SEED"
  start=$(date +%s)
  PGOPTIONS="-c client_min_messages=warning" psql "$TESTURL" -v ON_ERROR_STOP=1 -q -f supabase/seed/01_demo.sql
  if [ "$SEED" != "demo" ]; then
    PGOPTIONS="-c client_min_messages=warning" psql "$TESTURL" -v ON_ERROR_STOP=1 -q -f supabase/seed/02_bulk_lib.sql
    PGOPTIONS="-c client_min_messages=warning" psql "$TESTURL" -v ON_ERROR_STOP=1 -q -f "supabase/seed/03_$SEED.sql"
  fi
  echo "   loaded in $(( $(date +%s) - start ))s"
  psql "$TESTURL" -v ON_ERROR_STOP=1 -q -At -F ' ' -c "select 'posts', count(*) from public.\"Post\" union all select 'connections', count(*) from public.\"ConnectionRequest\" union all select 'users', count(*) from auth.users union all select 'notifications', count(*) from public.\"Notification\""
fi
echo "== test accounts"
psql "$TESTURL" -v ON_ERROR_STOP=1 -q -f supabase/tests/local/10_test_accounts.sql
echo "== tests"
psql "$TESTURL" -v ON_ERROR_STOP=1 -q -f supabase/tests/local/20_tests.sql > /dev/null
# B-01: Supabase Auth gọi hook trong một phiên MỚI của supabase_auth_admin, nơi lần đầu chạm bảng Profile chạy bằng role
# đó. Phải thử ở phiên riêng: trong phiên của 20_tests.sql, PostgreSQL đã lưu sẵn biểu thức index của Profile (tính bằng
# superuser) nên lỗi thiếu quyền (vd. USAGE trên schema extensions) bị che mất.
echo "== hook trong phiên mới của supabase_auth_admin"
psql "$TESTURL" -v ON_ERROR_STOP=1 -q -At -c "set role supabase_auth_admin" \
  -c "select public.custom_access_token_hook(jsonb_build_object('user_id', gen_random_uuid(), 'claims', '{}'::jsonb)) is not null" > /dev/null
echo "== ALL TESTS PASSED"
