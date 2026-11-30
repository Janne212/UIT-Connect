# Backend giai đoạn 1 — bản đồ chức năng → mã nguồn (schema v1.1)

Nhánh `UITConnect.v2`. Kiến trúc theo tài liệu *UIT Connect — Hướng dẫn triển khai website (Next.js, Supabase, Vercel)*: ràng buộc + trigger + RLS trong PostgreSQL, RPC `SECURITY DEFINER`, rồi mã server Next.js (Server Component / Server Action). Trình duyệt không bao giờ được tin; database là chốt chặn cuối.

```
Trang (page.tsx, Server Component)   ──đọc──▶ src/lib/queries/*   ──▶ Supabase (RLS, view security_invoker)
Form (Client) ──Server Action──▶ Zod (lib/validation) ──▶ src/lib/services/* ──▶ RPC / bảng (RLS + GRANT theo cột)
```

Database dựng trên **`schema_tables.sql` v1.1** (25 bảng PascalCase: `"Profile"`, `"Post"`, `"PortfolioItem"`, `"BusinessProblem"`, `"ConnectionRequest"`…). Bảng được chép nguyên văn; trigger, RLS, RPC, view, Storage, cron nằm ở các migration sau.

## 9 chức năng giai đoạn 1

| # | Chức năng | Server Action | Logic ghi | Đọc dữ liệu | Trang thô | Database |
|---|---|---|---|---|---|---|
| 1 | Đăng nhập account | `signIn`, `signOut`, `signUp`, `requestPasswordReset`, `updatePassword` — `(auth)/actions.ts`; `auth/confirm/route.ts` | Supabase Auth (cookie `@supabase/ssr`), `src/proxy.ts` | `lib/auth/session.ts` | `/login`, `/register`, `/forgot-password`, `/reset-password` | trigger `app.handle_new_user` (role student/company; MSSV lấy từ email `@gm.uit.edu.vn`), `rpc_admin_set_role/active` |
| 2 | Tạo/Thêm project/product/paper | `createPortfolioItemAction`, `updatePostAction`, `resubmitPostAction`, `setPostHiddenAction`, `deletePostAction` — `(app)/post-actions.ts` | `lib/services/posts.ts` → `rpc_create_portfolio_item` (Post + PortfolioItem + PostTag + ItemMember + kết quả nổi bật + PostReview lần 01 trong **một** giao dịch) | `lib/queries/teams.ts` (`loadTeamOptions`), `catalog.ts` (tag, GVHD) | `/portfolio/new`, `/portfolio/[id]/edit` | trigger kiểm tra GVHD là giảng viên, tác giả là thành viên đang hoạt động, loại tag hợp lệ |
| 3 | Tạo/Thêm bài toán doanh nghiệp | `createProblemAction`, `updatePostAction` | `rpc_create_business_problem` (hạn ≥ hôm nay giờ VN, yêu cầu / bàn giao / quyền lợi → `PostContentItem`) | `companies.ts` | `/problems/new`, `/problems/[id]/edit`, `/company` (hồ sơ DN bắt buộc trước) | trigger: công ty phải là của người tạo; chỉ sửa khi `solve_status = open` |
| 4 | Gửi yêu cầu kết nối 2 chiều (cửa sổ confirm + proposal) | `createConnectionRequestAction`, `recordAttachmentAction`, `withdrawConnectionAction` — `(app)/connections/actions.ts` | `rpc_create_connection_request`: sinh viên gửi **cá nhân** hoặc **theo nhóm** (nhóm trưởng); doanh nghiệp mời nhóm hoặc một sinh viên (thư ngỏ ≥ 10 ký tự). Tệp proposal đi thẳng từ trình duyệt lên bucket private `connection-attachments` | `getConnectionTtlOptions`, `getAttachmentLimits`, `listOpenCompanyProblems` | Nút **Tạo kết nối** (`components/connections/connection-request-form.tsx`) ở `/problems/[id]`, `/portfolio/[id]`, `/teams/[id]` | trùng yêu cầu đang chờ → lỗi; `"ConnectionParticipant"` ghi người tham gia |
| 5 | Bảng theo dõi trạng thái matching | `respondConnectionAction`, `completeMilestoneAction`, `endConnectionAction`, `extendConnectionAction` | `rpc_respond_connection` (từ chối bắt buộc lý do + ghi chú), `rpc_complete_milestone`, `rpc_end_connection`, `rpc_extend_connection` | `lib/queries/tracking.ts`: **(a)** `getPublishBoard` — chờ duyệt / hết hạn / bị từ chối / đã đăng; **(b)** `getConnectionBoard` — chờ phản hồi / hết hạn / bị từ chối / đã rút / đang thực hiện (% tiến độ) / đã dừng / đã hoàn thành, đánh dấu "Cần bạn xử lý" | `/my-posts`, `/connections`, `/connections/[id]` | trigger máy trạng thái kết nối; nhận 1 bên → tự từ chối các yêu cầu khác (`chose_other_partner`), sinh mốc tiến độ |
| 6 | Dashboard quản lý GV/điều phối | `reviewPostAction` — `(app)/moderation/actions.ts` | `rpc_review_post` (lý do từ `ReasonOption`, ghi chú, cho phép gửi lại) | `lib/queries/dashboard.ts` (`getStaffDashboard`) | `/dashboard` (lecturer/admin), `/moderation` | views `"ModerationQueue"`, `"ConnectionDashboard"`, `"FieldInterest"` |
| 7 | Trang chi tiết project/product/paper | — | `rpc_increment_post_view` | `getPortfolioItem` (nhóm, thành viên, tác giả, GVHD, kết quả nổi bật, liên kết, project cha/con, tệp) | `/portfolio/[id]` | RLS: người ngoài chỉ thấy bài đã duyệt, không ẩn, không xóa |
| 8 | Trang chi tiết bài toán | — | — | `getProblem` (doanh nghiệp + người đại diện, yêu cầu / bàn giao / quyền lợi, hạn, kinh phí) | `/problems/[id]` | như trên |
| 9 | Tìm kiếm theo lĩnh vực | — | — | `searchPortfolio`, `searchProblems` (tag lĩnh vực/kỹ năng/ngôn ngữ/công nghệ, từ khóa có/không dấu, loại, phân trang) | `/search`, `/portfolio`, `/problems` | `"PostTag"`, `app.f_unaccent` |

Chức năng hỗ trợ: nhóm sinh viên (`/teams`: tạo nhóm, mời theo tên hoặc MSSV, chấp nhận/từ chối lời mời, thu hồi, xóa thành viên, chuyển nhóm trưởng, rời nhóm), hồ sơ (`/profile`), thông báo theo tab (`/notifications`), tải tệp đính kèm qua signed URL (`/attachments/[id]`).

## Migration (chạy theo thứ tự, trên database **trống**)

| Tệp | Nội dung |
|---|---|
| `20261130000001_schema_v1_1_tables.sql` | `schema_tables.sql` v1.1 của nhóm, **chép nguyên văn** (25 bảng, enum, dữ liệu danh mục) |
| `20261130000002_auth_helpers.sql` | hàm quyền `app.*`, trigger tạo `"Profile"` khi đăng ký, RPC quản trị, `updated_at` |
| `20261130000003_triggers.sql` | kiểm tra nghiệp vụ (loại tag, lý do đúng ngữ cảnh, GVHD, tác giả, máy trạng thái kết nối, mốc tiến độ, giới hạn tệp…) |
| `20261130000004_rls_views.sql` | thu hồi quyền mặc định, RLS cho 25 bảng, GRANT theo cột, 3 view |
| `20261130000005_rpc_posts.sql` | tạo/sửa/đăng lại/duyệt/ẩn/xóa bài đăng |
| `20261130000006_rpc_teams_connections.sql` | nhóm + thông báo + vòng đời kết nối |
| `20261130000007_storage_cron.sql` | 2 bucket private + policy; `app.fn_expire_overdue()` chạy mỗi 10 phút bằng pg_cron |

**6 migration cũ (`202610…`) đã bị thay thế**: schema v1.1 đổi toàn bộ tên bảng/cột nên không thể nâng cấp tại chỗ. Project Supabase của nhóm phải **reset database** (hoặc tạo project mới) rồi chạy 7 tệp trên.

## Quyết định cần nhóm biết

1. Hai bảng theo dõi tách riêng theo sitemap: **publish** (`/my-posts`) và **kết nối** (`/connections`).
2. **Sửa bài = Publish lại**: lưu xong bài quay về Chờ duyệt (lần gửi mới trong `"PostReview"`). Bài bị từ chối với "không cho gửi lại" thì không sửa được.
3. **Kết nối cá nhân và theo nhóm** đều được hỗ trợ. Mỗi sinh viên chỉ có **một** kết nối đang thực hiện cùng lúc.
4. **Hoàn thành kết nối** yêu cầu doanh nghiệp đã xác nhận đủ mốc tiến độ (`"ConnectionMilestone"`, tạo từ `default_milestones` trong `SystemSetting`) và nhập tên sản phẩm bàn giao.
5. `contact_email` / `phone` trong `"Profile"` là thông tin **công khai** với người đã đăng nhập (theo schema). Email đăng nhập chỉ ở `auth.users`.
6. Tệp proposal/bàn giao/minh chứng đi thẳng từ trình duyệt lên Storage (Vercel giới hạn body 4.5 MB). Giới hạn dung lượng + MIME đọc từ `"SystemSetting"`.
7. Chưa làm (giai đoạn 2): đánh giá hai chiều sau kết nối, thành tích, kinh nghiệm hồ sơ, đăng nhập Google/Apple, gửi email từ hàng đợi `"Notification"`, trang quản trị tag/cài đặt.
