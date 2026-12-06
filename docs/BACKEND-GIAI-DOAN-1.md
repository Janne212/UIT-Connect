# Backend giai đoạn 1 — bản đồ chức năng → mã nguồn (schema v1.1)

> Ghi chú: các "trang thô" nêu dưới đây nằm ở nhánh `UITConnect.v2`, **không** mang sang nhánh này. Server Action nay ở `src/server/actions/`, route theo frontend. Xem `docs/DOI-CHIEU-FRONTEND-BACKEND.md`.

Nhánh `UITConnect.v2`. Kiến trúc theo tài liệu *UIT Connect — Hướng dẫn triển khai website (Next.js, Supabase, Vercel)*: ràng buộc + trigger + RLS trong PostgreSQL, RPC `SECURITY DEFINER`, rồi mã server Next.js (Server Component / Server Action). Trình duyệt không bao giờ được tin; database là chốt chặn cuối.

```
Trang (page.tsx, Server Component)   ──đọc──▶ src/lib/queries/*   ──▶ Supabase (RLS, view security_invoker)
Form (Client) ──Server Action──▶ Zod (lib/validation) ──▶ src/lib/services/* ──▶ RPC / bảng (RLS + GRANT theo cột)
```

Database dựng trên **`schema_tables.sql` + `schema_logic.sql` v1.1 của nhóm, chép nguyên văn** (25 bảng PascalCase, trigger nghiệp vụ, RLS, RPC nhóm, pg_cron). Theo thiết kế của logic, client **ghi thẳng vào bảng** và trigger + RLS kiểm tra mọi quy tắc; mã Next.js không tự đặt thêm luật nghiệp vụ. Phần ứng dụng cần thêm (view dashboard, Storage, tìm sinh viên, ghi bài đăng nhiều bảng trong một giao dịch) nằm ở `20261130000003_app_support.sql` và đều chạy bằng quyền người gọi.

## 9 chức năng giai đoạn 1

| # | Chức năng | Server Action | Ghi dữ liệu (lib/services) | Đọc dữ liệu | Trang thô | Quy tắc trong schema logic |
|---|---|---|---|---|---|---|
| 1 | Đăng nhập account | `signIn`, `signOut`, `signUp`, `requestPasswordReset`, `updatePassword` — `(auth)/actions.ts`; `auth/confirm/route.ts` | Supabase Auth; `signUp` gửi metadata (role, khoa, ngành, khóa, điện thoại, đồng ý điều khoản, tên công ty) | `lib/auth/session.ts` | `/login`, `/register` (chọn khoa), `/forgot-password`, `/reset-password` | `handle_new_user`: role chỉ student/company, MSSV từ email UIT, `contact_email` = email đăng ký, tự tạo `Company` khi có `company_name`; `tg_profile_guard` |
| 2 | Tạo/Thêm project/product/paper | `createPortfolioItemAction`, `updatePostAction`, `resubmitPostAction`, `setPostHiddenAction`, `deletePostAction` — `(app)/post-actions.ts` | `posts.ts` → `create_portfolio_item` / `update_post` (SECURITY INVOKER); gửi duyệt lại = thêm dòng `PostReview` | `teams.ts` (`loadTeamOptions`), `catalog.ts` | `/portfolio/new`, `/portfolio/[id]/edit` | `tg_post_before_insert` (chỉ sinh viên), `tg_item_before` (người đăng là thành viên, GVHD là giảng viên, khoa), `tg_itemmember_check`, `tg_check_tag_kind`, `tg_post_after_insert` (lượt duyệt 01) |
| 3 | Tạo/Thêm bài toán doanh nghiệp | `createProblemAction`, `updatePostAction` | `create_business_problem` | `companies.ts` | `/problems/new`, `/problems/[id]/edit`, `/company` | `tg_problem_before` (công ty của người đăng, hạn ≥ hôm nay, `solve_status` do hệ thống) |
| 4 | Gửi yêu cầu kết nối 2 chiều (cửa sổ confirm + proposal) | `createConnectionRequestAction`, `recordAttachmentAction`, `withdrawConnectionAction` | `connections.ts`: INSERT `ConnectionRequest`; tệp proposal tải thẳng lên bucket `connection-attachments` rồi INSERT `Attachment` | `getConnectionTtlOptions`, `getAttachmentLimits`, `listOpenCompanyProblems` | Nút **Tạo kết nối** ở `/problems/[id]` (cá nhân / theo nhóm), `/portfolio/[id]`, `/teams/[id]` (doanh nghiệp mời) | `tg_cr_before_insert`: bài toán đã duyệt, còn hạn, đang mở; **mọi thành viên** gửi thay mặt nhóm; tối đa **2** đề xuất chờ / sinh viên; chỉ doanh nghiệp đăng bài mới mời; UNIQUE chống trùng |
| 5 | Bảng theo dõi trạng thái matching | `respondConnectionAction`, `completeMilestoneAction`, `endConnectionAction` | UPDATE `ConnectionRequest.status` / `ConnectionMilestone.status` | `tracking.ts`: `getPublishBoard` (bài do mình đăng) + `getConnectionBoard` | `/my-posts`, `/connections`, `/connections/[id]` | `tg_cr_before_update`/`after_update`: bên nhận chấp nhận/từ chối (bắt buộc lý do), chỉ người gửi rút, doanh nghiệp hoàn thành (đủ mốc + tên bàn giao), **doanh nghiệp hoặc phía sinh viên** hủy (có lý do); tạo người tham gia + GVHD, mốc 50/75/100, hạn dự kiến = ước lượng hoặc 70 ngày |
| 6 | Dashboard quản lý GV/điều phối | `reviewPostAction` | UPDATE `PostReview` (duyệt / từ chối + lý do + cho gửi lại) | `dashboard.ts` | `/dashboard`, `/moderation` | `tg_review_before`/`after` (chỉ staff, lý do đúng ngữ cảnh, đồng bộ `Post.review_status`, thông báo) |
| 7 | Trang chi tiết project/product/paper | — | `increment_post_view` | `getPortfolioItem` | `/portfolio/[id]` | `post_read`: bài đã duyệt / của mình / staff |
| 8 | Trang chi tiết bài toán | — | `increment_post_view` | `getProblem` | `/problems/[id]` | như trên |
| 9 | Tìm kiếm theo lĩnh vực | — | — | `searchPortfolio`, `searchProblems` | `/search`, `/portfolio`, `/problems` | `search_tsv` + `app.f_unaccent` |

Chức năng hỗ trợ: nhóm sinh viên (`/teams`: tạo nhóm, mời theo tên/MSSV, **mã tham gia** `join_team_by_code` / `get_team_join_code`, chấp nhận/từ chối, thu hồi, xóa, chuyển nhóm trưởng `transfer_team_leadership`, rời nhóm), hồ sơ (`/profile`), thông báo (`/notifications`), tải tệp qua signed URL (`/attachments/[id]`).

## Migration (chạy theo thứ tự, trên database **trống**)

| Tệp | Nội dung |
|---|---|
| `20261130000001_schema_v1_1_tables.sql` | `schema_tables.sql` của nhóm, **chép nguyên văn** |
| `20261130000002_schema_v1_1_logic.sql` | `schema_logic.sql` của nhóm, **chép nguyên văn** (hàm tiện ích, trigger, RPC nhóm, pg_cron, GRANT, RLS) |
| `20261130000003_app_support.sql` | view `ModerationQueue` / `ConnectionDashboard` / `FieldInterest`; 2 bucket private + policy; `search_students`; `create_portfolio_item`, `create_business_problem`, `update_post` (SECURITY INVOKER — không thêm luật) |
| `20261130000004_fix_cr_receiver_null.sql` | sửa lỗi NULL trong `app.tg_cr_before_update` của logic (xem dưới) |

Các migration tự viết trước đây (trigger/RLS/RPC riêng) đã bỏ để dùng đúng logic của nhóm. Project Supabase đã chạy bản cũ cần **reset database** rồi chạy 4 tệp trên.

## Quyết định / lưu ý cho nhóm

1. **Lỗi trong `schema_logic.sql` đã sửa bằng migration 0004**: với kết nối theo nhóm, `applicant_id` là NULL nên `v_team` thành NULL thay vì false, khiến **mọi thành viên** (không chỉ trưởng nhóm) chấp nhận được lời mời và hủy được kết nối. Nên sửa luôn dòng `v_team :=` trong tệp gốc bằng `coalesce(new.applicant_id = v_uid, false)`.
2. **Chủ bài = người đăng** (`owns_post`): chỉ người đăng thấy bài chưa duyệt, sửa, ẩn, xóa, gửi duyệt lại và tải tệp minh chứng. Thành viên khác trong nhóm chỉ thấy bài sau khi được duyệt.
3. **Sửa bài đã duyệt giữ nguyên "Đã đăng"**; bài bị từ chối (được phép) / hết hạn: sửa rồi bấm **Gửi duyệt lại**.
4. **Không có gia hạn kết nối**: logic khóa `expected_end_at`; hạn dự kiến = ngày bắt đầu + `estimated_duration_days` (không có thì 70 ngày).
5. Khi một yêu cầu được chấp nhận, các yêu cầu khác của cùng bài toán **vẫn ở "Chờ phản hồi"** (logic không tự từ chối) nhưng không thể chấp nhận thêm (UNIQUE `uq_cr_one_active_per_problem`); chúng hết hạn theo cron.
6. `contact_email` mặc định là email đăng ký và hiển thị với mọi người đã đăng nhập; người dùng xóa ở `/profile` nếu không muốn chia sẻ.
7. Logic cho **khách chưa đăng nhập** đọc bài đã duyệt, doanh nghiệp, tag, khoa. Database đã sẵn sàng, nhưng giao diện hiện vẫn yêu cầu đăng nhập (trừ trang đăng ký đọc danh mục khoa); mở trang công khai là việc của nhóm frontend.
8. Chưa làm (giai đoạn 2): đánh giá hai chiều (`ConnectionReview`), thành tích, kinh nghiệm hồ sơ, đăng nhập Google/Apple, gửi email từ hàng đợi `Notification`.
