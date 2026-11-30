# Hợp đồng ghi dữ liệu (schema v1.1 — theo `schema_logic.sql`)

Theo thiết kế của `schema_logic.sql`, client **ghi thẳng vào bảng** bằng quyền người dùng; trigger + RLS kiểm tra mọi quy tắc. Lỗi trả về:

| Mã | Nguồn | Hiển thị (`src/lib/errors.ts`) |
|---|---|---|
| `23514` check_violation | trigger (câu tiếng Việt) hoặc CHECK của bảng | câu của trigger; CHECK quen thuộc (`ck_cr_message`, `ck_cr_reason`, `ck_cr_completed`, `ck_review_reject`…) đổi thành câu tiếng Việt |
| `42501` insufficient_privilege | trigger (câu tiếng Việt) hoặc RLS | câu của trigger; RLS -> "Bạn không có quyền…" |
| `23505` unique_violation | UNIQUE của bảng | theo tên ràng buộc, vd `uq_cr_one_active_per_problem` -> "Bài toán đã có kết nối đang thực hiện" |
| `P0001` / `P0002` | hàm | câu tiếng Việt của hàm |

UPDATE bị RLS lọc mất (0 dòng) không báo lỗi, nên service luôn `.select('id')` và báo "không có quyền" khi không dòng nào được sửa.

## Bài đăng

| Thao tác | Lệnh | Ai |
|---|---|---|
| Tạo project/product/paper | `rpc('create_portfolio_item', { p })` — khóa `p`: `post_type`, `team_id`, `parent_id`, `title`, `summary`, `description`, `project_form`, `cover_image_url`, `started_on`, `finished_on`, `paper_application`, `advisor_id`, `links[]`, `tag_ids[]`, `member_ids[]`, `highlights[]{metric_value,title,description}` | sinh viên là thành viên đang hoạt động của nhóm |
| Tạo bài toán | `rpc('create_business_problem', { p })` — `title`, `summary`, `description`, `collaboration_type`, `deadline_on`, `team_size_min/max`, `funding_amount_vnd`, `estimated_duration_days`, `extra{background,constraints}`, `tag_ids[]`, `requirements[]`, `deliverables[]`, `benefits[]` | doanh nghiệp có `Company` |
| Sửa nội dung | `rpc('update_post', { p_post, p })` | người đăng (trạng thái duyệt giữ nguyên) |
| Gửi duyệt lại | INSERT `PostReview (post_id, submitted_by)` | người đăng; chỉ khi bài hết hạn / bị từ chối mà được phép |
| Duyệt / từ chối | UPDATE `PostReview` set `status`, `reason_option_id`, `reason_note`, `allow_resubmit` where đang chờ | giảng viên, admin; từ chối bắt buộc lý do `post_rejection` + ghi chú |
| Ẩn / xóa mềm | UPDATE `Post` set `hidden_at` / `deleted_at` | người đăng |
| Lượt xem | `rpc('increment_post_view', { p_post })` | ai cũng được (bài công khai) |

Ba hàm `create_*` / `update_post` là SECURITY INVOKER (migration `..._app_support.sql`): chỉ gom nhiều INSERT/UPDATE vào một giao dịch, RLS + trigger áp dụng như ghi từng bảng.

## Nhóm

| Thao tác | Lệnh | Ai |
|---|---|---|
| Tạo nhóm | INSERT `StudentTeam (name, description, created_by)` | sinh viên (trigger thêm người tạo làm trưởng nhóm) |
| Mời | INSERT `TeamMember (team_id, profile_id, membership_status='invited', invited_by)`; mời lại người đã từ chối/hết hạn/rời: UPDATE `membership_status='invited'` | trưởng nhóm; chỉ mời sinh viên |
| Nhận / từ chối lời mời | UPDATE `membership_status` = `active` / `declined` | người được mời |
| Thu hồi / xóa thành viên | UPDATE `membership_status` = `revoked` / `left` | trưởng nhóm |
| Rời nhóm | UPDATE `membership_status='left'` | thành viên (trưởng nhóm phải chuyển quyền trước) |
| Chuyển trưởng nhóm | `rpc('transfer_team_leadership', { p_team, p_new_leader })` | trưởng nhóm |
| Mã tham gia | bật/tắt: UPDATE `StudentTeam.join_code`; xem: `rpc('get_team_join_code')`; vào nhóm: `rpc('join_team_by_code', { p_code })` | trưởng nhóm / sinh viên |
| Tìm sinh viên | `rpc('search_students', { p_query, p_limit })` — tên có/không dấu hoặc đúng MSSV | người đã đăng nhập |

## Kết nối

| Thao tác | Lệnh | Ai |
|---|---|---|
| Gửi / mời | INSERT `ConnectionRequest` (`id` sinh sẵn, `problem_id`, `applicant_type`, `team_id` hoặc `applicant_id`, `item_id`, `direction`, `requested_by`, `message`, `context_goal`, `technical_proposal`, `resources_support`, `expires_at`) | sinh viên: cá nhân hoặc **thành viên bất kỳ** thay mặt nhóm, tối đa 2 đề xuất chờ; doanh nghiệp: chỉ bài toán của mình, thư ngỏ ≥ 10 ký tự |
| Chấp nhận / từ chối | UPDATE `status` = `in_progress` / `rejected` (+ `reason_option_id`, `reason_note`) | bên nhận: doanh nghiệp, hoặc sinh viên cá nhân / trưởng nhóm |
| Rút | UPDATE `status='withdrawn'` | chỉ người gửi, khi đang chờ |
| Xác nhận mốc | UPDATE `ConnectionMilestone` set `status='completed'`, `disbursement_amount_vnd` | doanh nghiệp; theo thứ tự; tổng giải ngân ≤ kinh phí |
| Hoàn thành | UPDATE `status='completed'`, `deliverable_name`, `outcome_summary` | doanh nghiệp; đủ mốc |
| Hủy | UPDATE `status='cancelled'` + lý do `connection_cancellation` + ghi chú | doanh nghiệp hoặc phía sinh viên (cá nhân / trưởng nhóm) |
| Tệp đính kèm | tải lên bucket `{connection_id}/…` rồi INSERT `Attachment` | các bên của kết nối |

Không có gia hạn: các mốc thời gian (`expected_end_at`…) do hệ thống quản lý.

## Views (security_invoker — tuân theo RLS của người xem)

`"ModerationQueue"`, `"ConnectionDashboard"`, `"FieldInterest"` (migration app_support) và `"ConnectionProgress"` (schema tables).

## Hàm định kỳ (pg_cron, trong schema logic)

`app.expire_overdue()` mỗi 15 phút: hết hạn duyệt bài, hết hạn yêu cầu kết nối, hết hạn lời mời nhóm. `app.send_reminders()` mỗi ngày 01:00 UTC: nhắc kết nối quá hạn dự kiến (mỗi `reminder_interval_days`), nhắc doanh nghiệp khi bài toán còn `problem_deadline_reminder_days` (7) ngày.
