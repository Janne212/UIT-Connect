-- =====================================================================================
-- BỘ DỮ LIỆU MOCK (1) — website mới đi vào hoạt động khoảng 5 tháng
--   ~350 bài đăng (cộng 46 bài của 01_demo.sql vẫn dưới 500), vài chục kết nối, 180 sinh viên, 24 doanh nghiệp.
-- Nạp sau 01_demo.sql và 02_bulk_lib.sql, chỉ trên database local (xem docs/MOI-TRUONG.md mục 6).
-- =====================================================================================
set session_replication_role = replica;

select * from seed_bulk.run('{
  "span_days": 150, "cohorts": [22, 23, 24, 25],
  "lecturers": 6, "students": 180, "companies": 24, "teams": 60, "dissolved_pct": 0,
  "problems": 110, "items": 240, "product_conns": 6, "spam_bursts": 1,
  "notif_days": 150
}'::jsonb);

set session_replication_role = origin;
drop schema seed_bulk cascade;
analyze;
