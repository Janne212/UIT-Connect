-- =============================================================================
-- S-08: trang Duyệt bài của giảng viên không hiện bài nào (bộ mock large)
--
-- Lỗi:
--   * Trang /review đọc hai danh sách: mọi bài đang chờ duyệt và 300 bài đã chốt gần nhất
--     (review_status <> 'pending', sắp theo updated_at giảm dần; src/lib/queries/frontend.ts,
--     listReviewPosts). Post không có index theo updated_at nên Postgres dựng phần nhúng
--     (PostReview, BusinessProblem, PortfolioItem, người đăng) cho cả 54.560 bài rồi mới sắp xếp
--     và lấy 300 bài.
--   * Policy review_read (migration 0002) là (app.owns_post(post_id) or app.is_staff()): với mỗi
--     dòng PostReview được nhúng, Postgres gọi owns_post() (tra Post, trưởng nhóm...) rồi mới tới
--     is_staff(), khoảng 0,2 ms một dòng. Tổng cộng 12 giây > statement_timeout 8 giây của role
--     authenticated -> lớp nối trả "Có lỗi xảy ra", trang hiện "Không có bài đăng nào" dù có 808
--     bài chờ duyệt (ô thống kê vẫn đếm đúng vì đếm bằng truy vấn riêng). Tìm theo từ khóa phổ biến
--     cũng chậm như vậy (vd "nhom": 11,6 giây).
--
-- Cách sửa (không đổi quyền):
--   1. Index ix_post_recent_update (updated_at desc) trên bài chưa xóa: danh sách bài đã chốt lấy
--      theo thứ tự rồi dừng sau 300 bài. Điều kiện riêng chỉ có deleted_at is null (hằng trong câu
--      truy vấn), vì PostgREST truyền 'pending' dưới dạng tham số nên index có điều kiện
--      review_status không được dùng.
--   2. review_read: (select app.is_staff()) đứng trước và tính một lần cho cả truy vấn (InitPlan);
--      GV / admin không còn gọi owns_post() cho từng dòng. Người khác vẫn đọc theo owns_post().
--
-- Kết quả đo với SEED=large, tài khoản GV: bài đã chốt 12 giây -> 14 ms; bài chờ duyệt 54 ms;
-- tìm "nhom" 11,6 giây -> 14 ms, "thuc hien" 4,1 giây -> 15 ms.
-- =============================================================================

-- ---------------------------------------------------------------- 1. Index cho danh sách bài đã chốt
create index if not exists ix_post_recent_update on public."Post" (updated_at desc) where deleted_at is null;

-- ---------------------------------------------------------------- 2. Policy đọc lượt duyệt
drop policy if exists review_read on public."PostReview";
create policy review_read on public."PostReview" for select to authenticated
  using ((select app.is_staff()) or app.owns_post(post_id));

analyze public."Post";
