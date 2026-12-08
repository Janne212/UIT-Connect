-- =====================================================================================
-- BỘ DỮ LIỆU MOCK (2) — website đã hoạt động khoảng 3 năm
--   56.000 bài đăng (14.000 bài toán + 42.000 sản phẩm / dự án / bài báo), vài nghìn kết nối,
--   20.000 sinh viên, 1.500 doanh nghiệp, 12.000 nhóm. Nạp mất vài phút.
-- Nạp sau 01_demo.sql và 02_bulk_lib.sql, chỉ trên database local (xem docs/MOI-TRUONG.md mục 6).
-- =====================================================================================
set session_replication_role = replica;

select * from seed_bulk.run('{
  "span_days": 1095, "cohorts": [21, 22, 23, 24, 25],
  "lecturers": 60, "students": 20000, "companies": 1500, "teams": 12000, "dissolved_pct": 0.015,
  "problems": 14000, "items": 42000, "product_conns": 400, "spam_bursts": 4,
  "notif_days": 120
}'::jsonb);

set session_replication_role = origin;
drop schema seed_bulk cascade;
analyze;
