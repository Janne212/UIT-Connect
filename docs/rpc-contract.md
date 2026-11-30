# Hợp đồng các hàm RPC (schema v1.1)

Mọi RPC là `SECURITY DEFINER`, `search_path = ''`, chỉ cấp `execute` cho `authenticated`. Tài khoản bị khóa (`is_active = false`) bị từ chối. Lỗi nghiệp vụ trả mã `P0001` (hoặc `23514` từ trigger) kèm **câu tiếng Việt** hiển thị thẳng cho người dùng qua `src/lib/errors.ts`; thiếu quyền trả `42501`; không tìm thấy trả `P0002`.

## Bài đăng — `20261130000005_rpc_posts.sql`

| RPC | Ai gọi | Ghi chú |
|---|---|---|
| `rpc_create_portfolio_item(p jsonb) → uuid` | sinh viên, thành viên đang hoạt động của `team_id` | khóa `p`: `post_type` (project/product/paper), `team_id`, `parent_id`, `title`, `summary`, `description`, `project_form`, `cover_image_url`, `started_on`, `finished_on`, `paper_application`, `advisor_id`, `links[]`, `tag_ids[]`, `member_ids[]`, `highlights[]{metric_value,title,description}`. Tạo PostReview lần 01 (chờ duyệt) |
| `rpc_create_business_problem(p jsonb) → uuid` | doanh nghiệp có `"Company"` | khóa: `title`, `summary`, `description`, `collaboration_type`, `deadline_on` (≥ hôm nay giờ VN), `team_size_min/max`, `funding_amount_vnd`, `estimated_duration_days`, `extra{background,constraints}`, `tag_ids[]`, `requirements[]`, `deliverables[]`, `benefits[]` (`{title,description}`) |
| `rpc_update_post(p_post, p jsonb)` | người quản lý bài | thay nội dung + gửi duyệt lại; chặn khi bị từ chối mà không cho gửi lại, hoặc bài toán không còn mở |
| `rpc_resubmit_post(p_post)` | người quản lý bài | khi bài hết hạn duyệt hoặc bị từ chối có cho gửi lại |
| `rpc_review_post(p_post, p_approve, p_reason_option_id, p_reason_note, p_allow_resubmit)` | giảng viên, admin | từ chối bắt buộc lý do `post_rejection` + ghi chú; báo cho tác giả và thành viên nhóm |
| `rpc_set_post_hidden(p_post, p_hidden)` | người quản lý bài | ẩn/hiện khỏi danh mục |
| `rpc_delete_post(p_post)` | người quản lý bài | xóa mềm; chặn khi bài toán đang thực hiện; đóng các yêu cầu đang chờ |
| `rpc_increment_post_view(p_post)` | ai cũng được (bài công khai) | |

## Nhóm — `20261130000006_rpc_teams_connections.sql`

| RPC | Ai gọi |
|---|---|
| `rpc_invite_team_member(p_team, p_profile)` | nhóm trưởng; lời mời hết hạn sau `team_invite_ttl_days` |
| `rpc_respond_team_invitation(p_team, p_accept)` | người được mời |
| `rpc_remove_team_member(p_team, p_profile)` | nhóm trưởng (đang mời → thu hồi, đang hoạt động → rời) |
| `rpc_transfer_team_leader(p_team, p_new_leader)` | nhóm trưởng |
| `rpc_leave_team(p_team)` | thành viên (nhóm trưởng phải chuyển quyền trước) |
| `rpc_search_students(p_query, p_limit) → table(id, full_name, student_code, major, cohort, avatar_url)` | tìm theo tên có/không dấu hoặc đúng MSSV (SECURITY INVOKER) |

## Kết nối — `20261130000006_rpc_teams_connections.sql`

| RPC | Ai gọi | Ghi chú |
|---|---|---|
| `rpc_create_connection_request(p jsonb) → uuid` | sinh viên (cá nhân / nhóm trưởng) hoặc doanh nghiệp sở hữu bài toán | khóa: `problem_id`, `applicant_type` (team/individual), `team_id`, `applicant_id`, `item_id`, `message`, `context_goal`, `technical_proposal`, `resources_support`, `ttl_days` (∈ `connection_ttl_options_days`). Trùng yêu cầu đang chờ → lỗi |
| `rpc_respond_connection(p_id, p_accept, p_reason_option_id, p_reason_note)` | bên nhận | đồng ý → `in_progress`, bài toán → đang thực hiện, sinh mốc tiến độ, tự từ chối yêu cầu khác; từ chối bắt buộc lý do `connection_rejection` + ghi chú |
| `rpc_withdraw_connection(p_id)` | bên gửi, khi đang chờ | |
| `rpc_complete_milestone(p_milestone, p_disbursement_vnd)` | doanh nghiệp sở hữu bài toán | xác nhận lần lượt theo `seq`; tổng giải ngân ≤ kinh phí |
| `rpc_end_connection(p_id, p_outcome, p_reason_option_id, p_reason_note, p_deliverable_name, p_outcome_summary)` | doanh nghiệp | `completed` cần đủ mốc + tên sản phẩm bàn giao (bài toán → đã giải quyết); `cancelled` cần lý do `connection_cancellation` + ghi chú (bài toán → mở lại) |
| `rpc_extend_connection(p_id, p_new_end)` | doanh nghiệp | hạn mới phải sau hạn hiện tại |

## Quản trị — `20261130000002_auth_helpers.sql`

`rpc_admin_set_role(p_user, p_role)`, `rpc_admin_set_active(p_user, p_active)` (khóa → đặt `banned_until`). Chỉ admin.

## Views (security_invoker — tuân theo RLS của người xem)

`"ModerationQueue"` (bài đang chờ duyệt + hạn), `"ConnectionDashboard"` (kết nối + tiến độ, số ngày phản hồi/thực hiện, quá hạn), `"FieldInterest"` (lĩnh vực được quan tâm).

## Hàm cron (không gọi từ client)

`app.fn_expire_overdue()` mỗi 10 phút: hết hạn duyệt bài, hết hạn yêu cầu kết nối, hết hạn lời mời nhóm, nhắc kết nối quá hạn, báo bài toán sắp hết hạn nhận hồ sơ.
