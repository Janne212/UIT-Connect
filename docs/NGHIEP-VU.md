# Luật nghiệp vụ — UIT Connect

> Phần C của bộ tài liệu (mục 12–18): phân quyền, vòng đời trạng thái, quy tắc nghiệp vụ, tham số hệ thống, dữ liệu / tìm kiếm / tệp / thông báo / thời gian, hợp đồng ghi dữ liệu, UCAI. Bản tóm tắt ở cuối `CLAUDE.md`.
> Số mục đánh liên tục trong bộ tài liệu: 1–11 `CLAUDE.md` (chi tiết mục 4–6 ở `docs/MOI-TRUONG.md`), 12–18 file này, 19 `docs/LUONG-CHUC-NANG.md`, 20–23 `docs/TRANG-THAI.md` (tra mã C/B/L/T/S/U/Q/D).
> **Tài liệu khác code thì code đúng:** luật dữ liệu theo `supabase/migrations/` (hàm / trigger lấy bản ở migration mới nhất). Đổi luật thì sửa file này trong cùng PR.

## 12. Phân quyền

### 12.1 Vai trò

| Vai trò | Cách có tài khoản | Ghi chú |
|---|---|---|
| `student` | Tự đăng ký (email + mật khẩu, hoặc Google / Apple rồi hoàn tất đăng ký, L-14) | Chọn ngành, khoa tự suy ra theo ngành (L-09). MSSV tự điền khi email dạng `<6–12 chữ số>@gm.uit.edu.vn`; email khác thì để trống, SV không tự nhập được, admin sửa ở trang Quản trị (L-22) |
| `company` | Tự đăng ký (như SV) | 1 tài khoản = 1 doanh nghiệp; tài khoản đứng tên người đại diện (`Profile.full_name` = `Company.representative_name`, L-08) |
| `lecturer` | Admin đổi vai trò ở trang Quản trị (`/admin`) hoặc bằng SQL | Không tự đăng ký |
| `admin` | Admin đầu tiên tạo bằng SQL; admin khác do admin nâng quyền ở trang Quản trị | Người nắm quyền cao nhất (L-13): có vai trò riêng ở frontend (trang chính `/admin`), vẫn duyệt bài như GV. Gửi `role: 'admin'` lúc đăng ký bị bỏ qua → `student` |

Chỉ admin hoặc hệ thống đổi được `role`, `student_code`, `is_active`, `signup_pending` (`tg_profile_guard`); admin làm qua RPC `admin_update_account` (luật ở mục 13.1). Vai trò mới chỉ vào JWT khi token làm mới (tối đa 1 giờ, `jwt_expiry = 3600`); trong lúc đó database vẫn kiểm tra theo `Profile`.

**Tài khoản chờ hoàn tất đăng ký** (`Profile.signup_pending`, L-14): tài khoản tạo bằng Google / Apple lần đầu chưa có vai trò thật (database ghi tạm `student`), chưa đồng ý điều khoản. JWT có claim `signup_pending: true`; `proxy.ts` chỉ cho vào `/register/complete`; lớp nối (`getViewer`) và layout (`getServerSession`) coi như khách. Hoàn tất bằng RPC `complete_signup`.

### 12.2 Chế độ hệ thống

- Một lệnh là "của hệ thống" khi `auth.uid() is null` (service role, cron, migration) **hoặc** cờ phiên `app.sys = '1'` (`app.is_system()`).
- Hàm `SECURITY DEFINER` cần ghi cột bị khóa: `v_prev := app.sys_on(); …; perform app.sys_off(v_prev);`.
- Chỉ hệ thống được ghi: `Post.review_status`, `published_at`, `view_count`, `post_code`, `created_by`, `post_type`, `search_owner`; `BusinessProblem.solve_status`; mốc thời gian vòng đời của `ConnectionRequest` (`responded_*`, `started_at`, `expected_end_at`, `ended_at`, `expires_at`); mọi trạng thái `expired`. `trg_post_guard` khóa cột và chặn sửa bài đã xóa (trừ hệ thống).

### 12.3 Hàm kiểm tra quyền (`app.*`)

`my_role()`, `is_staff()` (lecturer hoặc admin, **đang hoạt động**), `is_admin()` (đang hoạt động; L-13: tài khoản bị khóa mất quyền ngay, không đợi token hết hạn), `is_team_member(team)`, `is_team_leader(team)`, `is_item_leader(item)`, `is_item_team_member(item)`, `owns_company(company)`, `owns_problem(problem)`, `owns_post(post)`, `can_view_post(post)`, `is_connection_party(conn)`, `is_problem_connection_party(post)`, `owns_connection_problem(conn)`, `cr_receiver(conn)`.

- **Người quản lý bài** (`owns_post`): bài toán → người đăng; sản phẩm của nhóm → **trưởng nhóm hiện tại** (L-25; chuyển quyền thì quyền quản lý đi theo, `created_by` chỉ ghi ai đã đăng); sản phẩm cá nhân → người đăng (U-03).
- **Phía sở hữu sản phẩm** (`is_item_team_member`): thành viên đang hoạt động của nhóm, hoặc người đăng sản phẩm cá nhân; xem được sản phẩm ở mọi trạng thái.
- **Các bên của kết nối** (`is_connection_party`): người gửi, SV cá nhân, thành viên đang hoạt động của nhóm, DN của kết nối (`company_id`), người có tên trong `ConnectionParticipant`. Các bên đọc được bài toán / sản phẩm của kết nối kể cả khi bài đã ẩn hoặc xóa (B-11).
- **"Trưởng nhóm"** tính tại thời điểm thao tác (B-05): chuyển quyền xong thì trưởng nhóm mới làm.

### 12.4 Ma trận quyền ở database

| Thao tác | Khách | SV | DN | GV / admin | Kiểm tra ở |
|---|---|---|---|---|---|
| Xem bài đã duyệt, DN, nhãn, khoa, ngành | ✔ | ✔ | ✔ | ✔ | `post_read`, `company_read`, `tag_read`, `faculty_read`, `major_read` |
| Xem hồ sơ, nhóm, thành viên đang hoạt động | ✔ theo cột (không email liên hệ, SĐT, MSSV, mã tham gia) | ✔ | ✔ | ✔ | GRANT theo cột cho `anon` (B-03) |
| Xem bài chưa duyệt, lịch sử duyệt | — | người quản lý, phía sở hữu sản phẩm, các bên kết nối | người quản lý, các bên kết nối | ✔ | `post_read`, `review_read` |
| Sửa hồ sơ của mình | — | ✔ (`save_student_profile`; ngành → khoa theo `trg_profile_major`) | ✔ | ✔ | `profile_update` |
| Hoàn tất đăng ký (tài khoản Google / Apple mới) | — | chính mình khi `signup_pending` | như SV | — | `complete_signup` (L-14) |
| Tạo / sửa hồ sơ DN | — | — | của mình | — | `company_insert/update`, `tg_company_owner_role` |
| Tạo nhóm, vào nhóm bằng mã | — | ✔ | — | — | `tg_team_before_insert`, `join_team_by_code` |
| Sửa nhóm, bật / tắt / xem mã tham gia, mời, thu hồi, xóa thành viên, chuyển trưởng nhóm | — | trưởng nhóm | — | admin: sửa nhóm | `team_update`, `get_team_join_code`, `tg_teammember_before`, `transfer_team_leadership` |
| Nhận / từ chối lời mời | — | người được mời | — | — | `tg_teammember_before` |
| Rời nhóm | — | thành viên; trưởng nhóm chuyển quyền trước, trừ khi còn một mình (T-07) | — | — | `tg_teammember_before` |
| Đăng project / product / paper | — | sản phẩm nhóm: trưởng nhóm (L-25); sản phẩm cá nhân: mọi SV (U-03) | — | — | `tg_post_before_insert`, `tg_item_before` |
| Đăng bài toán | — | — | có `Company` | — | `create_business_problem`, `tg_problem_before` |
| Sửa nội dung, ẩn, xóa, gửi duyệt lại | — | người quản lý | người quản lý | RLS cho phép, chưa có action | `post_update`, `review_insert`, `update_post`, `delete_pending_post` |
| Duyệt, từ chối, gỡ duyệt, duyệt lại | — | — | — | ✔ | `review_post`, `tg_review_before` |
| Đặt `is_showcase` / `is_featured` | — | — | — | ✔ | `tg_staff_only_flag` |
| Gửi đề xuất tới bài toán | — | cá nhân, hoặc **chỉ trưởng nhóm** thay nhóm (L-03) | — | — | `tg_cr_before_insert` |
| Mời SV / nhóm vào bài toán; kết nối thẳng tới sản phẩm | — | — | chủ bài toán (mời chủ một sản phẩm đã duyệt vào bài toán của mình, C-05); mọi DN với sản phẩm đã duyệt (L-15) | — | `tg_cr_before_insert` |
| Gỡ hẳn yêu cầu vừa gửi (tải proposal lỗi, UC1) | — | người gửi: còn chờ, tạo chưa quá 15 phút, chưa có tệp | — | — | `discard_connection_request` |
| Lưu email kèm thao tác kết nối (C-06) | — | người gửi yêu cầu; người vừa đồng ý / từ chối | như SV | — | `tg_cm_before_insert`, `cm_insert` (chỉ cấp INSERT 5 cột; trạng thái gửi chỉ server ghi) |
| Sửa / rút yêu cầu đang chờ | — | bên gửi (nhóm: trưởng nhóm hiện tại; rút: người gửi hoặc trưởng nhóm) | bên gửi | — | `update_connection_request`, `tg_cr_before_update` |
| Chấp nhận / từ chối yêu cầu | — | bên nhận: SV cá nhân hoặc trưởng nhóm | bên nhận: DN của kết nối | — | `tg_cr_before_update` |
| Phê duyệt / từ chối proposal, ghi giải ngân, hoàn thành (chấm sao) | — | — | DN của kết nối | — | `tg_cr_before_update`, `tg_milestone_before`, `complete_connection` |
| Báo cáo mốc, hoàn tất giai đoạn thực hiện | — | phía SV (trưởng nhóm / SV cá nhân) | — | — | `tg_milestone_before`, `tg_cr_before_update` |
| Đánh giá DN sau khi hoàn thành | — | phía SV (không bắt buộc) | — | — | `tg_review_conn_before`, `uq_review_side` |
| Hủy kết nối đang triển khai (kèm biên bản) | — | phía SV | DN | — | `tg_cr_before_update` (L-16) |
| Xem kết nối, mốc, người tham gia, email kết nối | — | các bên | các bên | ✔ | `cr_read`, `ms_read`, `cp_read`, `cm_read` |
| Tải tệp lên bài / kết nối | — | người quản lý bài; các bên | như SV | — | `att_insert`, `post_files_write`, `conn_files_write` |
| Tải tệp xuống | tệp công khai của bài đang hiện | tệp của bài xem được; tệp kết nối: các bên | như SV | ✔ | `attachment_link`, policy Storage (B-04) |
| Báo cáo spam: xem, quét ngay, xử lý | — | — | — | ✔ | `scan_connection_spam`, `list_spam_reports`, `resolve_spam_report` |
| Sửa `SystemSetting`, `ReasonOption`, `Major` | — | — | — | admin | `setting_write`, `reason_write`, `major_admin_*` |
| Xem danh sách tài khoản (kèm email đăng nhập); khóa / mở khóa, đổi vai trò, sửa MSSV | — | — | — | admin | `admin_list_accounts`, `admin_update_account` (L-13) |
| Nhãn | — | tạo | tạo | GV tạo, sửa; admin thêm xóa | `tag_insert`, `tag_staff_upd`, `tag_admin_del` |
| Thông báo | — | đọc / đánh dấu đã đọc / xóa của mình | như SV | như SV | `notif_*`; chỉ hệ thống tạo (`app.notify`) |

Khách không ghi được gì: không cấp INSERT / UPDATE / DELETE và không cấp RPC ghi cho `anon`.

### 12.5 Vai trò ở lớp nối (`requireUser` trong `src/server/bridge/actions.ts`, chỉ để báo lỗi sớm)

| Vai trò | Action |
|---|---|
| Không cần đăng nhập | `signInAction`, `signOutAction`, `registerAction`, `requestPasswordResetAction`, `recordViewAction`, `startOAuthAction` (L-14) |
| Phiên đặc biệt (không qua `requireUser`) | `completeSignupAction` (phiên Google / Apple chưa hoàn tất, L-14), `updatePasswordAction` (phiên từ link khôi phục, L-12) |
| student | `createProductAction`, `updateProductAction`, `reportProgressAction`, `createGroupAction`, `respondGroupInviteAction`, `teamMemberAction`, `leaveGroupAction`, `joinGroupByCodeAction`, `setGroupJoinCodeAction`, `updateStudentAction`, `discardConnectionAction` |
| company | `createProblemAction`, `updateProblemAction`, `approveProposalAction`, `completeConnectionAction`, `updateCompanyAction` |
| student, company | `deletePostAction`, `setPostHiddenAction`, `resubmitPostAction`, `recordAttachmentAction`, `createConnectionAction`, `withdrawConnectionAction`, `updateConnectionRequestAction`, `acceptConnectionAction`, `rejectConnectionAction`, `cancelConnectionAction`, `sendConnectionRequestAction` (UC1, UC2), `respondConnectionAction` (UC3), `deliverConnectionMailAction` |
| lecturer, admin | `reviewPostAction`, `scanSpamAction`, `resolveSpamAction` |
| admin | `adminUpdateAccountAction`; đọc: `reads.adminListAccounts` (L-13) |
| Mọi người đã đăng nhập | `markNotificationsReadAction` |

`requireUser`: chưa đăng nhập, tài khoản bị khóa hoặc chưa hoàn tất đăng ký → "Vui lòng đăng nhập để tiếp tục"; sai vai trò → "Bạn không có quyền thực hiện thao tác này". (Lớp cũ `src/server/actions/*` và `requireRole` đã xóa, D-01.)

### 12.6 Phân quyền route (`src/constants/roles.ts`, chặn ở `src/proxy.ts`)

| Route | Khách | SV | DN | GV | Admin |
|---|:-:|:-:|:-:|:-:|:-:|
| `/`, `/problems`, `/products` | ✓ | ✓ | ✓ | ✓ | ✓ |
| `/problems/[id]`, `/products/[id]` (U-42) | → login (bấm thẻ: popup mời đăng nhập) | ✓ | ✓ | ✓ | ✓ |
| `/profiles/*/[id]`, `/groups/[id]`, `/guides/*`, `/privacy`, `/terms` | ✓ | ✓ | ✓ | ✓ | ✓ |
| `/login`, `/register/*` (gồm `/register/complete`), `/forgot-password` | ✓ | → trang chính | → trang chính | → trang chính | → trang chính |
| `/profiles/student`, `/groups`, `/groups/join`, `/forms/product`, `/manage/student-posts`, `/settings/student` | → login | ✓ | → `/products` | → `/review` | → `/admin` |
| `/profiles/company`, `/forms/problem`, `/manage/company-posts`, `/settings/company` | → login | → `/problems` | ✓ | → `/review` | → `/admin` |
| `/connections` | → login | ✓ | ✓ | → `/review` | → `/admin` |
| `/review` | → login | → `/problems` | → `/products` | ✓ | ✓ |
| `/notifications` | → login | ✓ | ✓ | ✓ | ✓ |
| `/settings/security` (U-88) | → login | ✓ | ✓ | ✓ | ✓ |
| `/admin` (L-13) | → login | → `/problems` | → `/products` | → `/review` | ✓ |

Chưa đăng nhập bị chuyển tới `/login?next=…`. Chi tiết bài toán / sản phẩm chỉ chặn khách ở giao diện (`childrenOnly` trong `PROTECTED_ROUTES`, U-42): database vẫn cho khách đọc bài đã duyệt (`post_read`, ma trận 12.4), lý do ở `docs/TRANG-THAI.md` mục 22. Tài khoản chưa hoàn tất đăng ký (L-14, chế độ Supabase) chỉ vào được `/register/complete`, `/auth/*`, `/api/*`, `/terms`, `/privacy`; trang khác chuyển về `/register/complete` (`PENDING_ALLOWED` ở `src/constants/roles.ts`).

## 13. Vòng đời trạng thái

### 13.1 Tài khoản

- **Quyết định 06/12/2026 (đã làm):** mật khẩu ≥ 8 ký tự (C-01); nhận mọi email (C-02); đăng xuất về `/`. **Quyết định 08/12/2026 (đã làm, thay C-03):** đăng ký xong tự đăng nhập, vào `/settings/student` / `/settings/company` (C-04); project bật xác nhận email thì chưa có phiên, về `/?registered=confirm`.
- **Đăng ký:** `registerAction` → `registerSchema` → `supabase.auth.signUp` kèm metadata (`role`, `full_name`, `major`, `cohort`, `phone`, `accepted_terms`; DN thêm `company_name`, `representative_name`, `website`) → trigger `handle_new_user` tạo `Profile` (+ `Company`) → có phiên thì vào trang chính của vai trò (C-04), chưa có (bật xác nhận email) thì về `/?registered=confirm`.
  - SV (L-09): chọn **ngành** (bắt buộc) trong danh mục `Major` (12 ngành); `trg_profile_major` nhận tên hoặc mã ngành, lưu đúng tên trong danh mục và gán `faculty_id` theo ngành (ngành lạ → 23514). Hồ sơ SV hiện ngành; thẻ sản phẩm, bộ lọc vẫn theo khoa.
  - DN (L-08): nhập **tên doanh nghiệp** và **họ tên người đại diện** (bắt buộc). `full_name` của tài khoản = người đại diện; `handle_new_user` ghi `Company.name` và `Company.representative_name`.
- **Bảo mật và riêng tư (U-88, `/settings/security`, mọi vai trò):** email đăng nhập chỉ nằm ở `auth.users`, chỉ chính chủ đọc (`securityInfo` dùng `auth.getUser()` của phiên). **Đổi mật khẩu** (`changePasswordAction`): nhập mật khẩu hiện tại (kiểm tra bằng `signInWithPassword` lại chính tài khoản; sai → "Mật khẩu hiện tại không đúng"), mật khẩu mới 8–72 ký tự, khác mật khẩu hiện tại; xong thì `signOut({ scope: 'others' })` (thiết bị khác bị đăng xuất, thiết bị đang dùng giữ phiên). Tài khoản chỉ dùng Google / Apple (không có danh tính `email`) không có mật khẩu: đặt qua email khôi phục (`requestPasswordReset`). **Đổi email** (`changeEmailAction`): nhập mật khẩu hiện tại (trừ tài khoản không có mật khẩu); email trùng tài khoản khác → "Email này đã được đăng ký."; `updateUser({ email })` gửi liên kết xác nhận tới cả email cũ và mới (`double_confirm_changes`), liên kết về `/auth/confirm?next=/settings/security?email=done`. Thử trên Supabase local: mở một liên kết là đổi xong, liên kết còn lại báo hết hạn, nên trang báo trung tính (`email=check`: xem lại email đăng nhập). Đổi email không đổi `contact_email` (email liên hệ công khai) và MSSV. **Đăng xuất khỏi mọi thiết bị** (`signOutEverywhereAction`): `signOut({ scope: 'global' })`, về `/login`. Chế độ dữ liệu mẫu: đổi email / mật khẩu ngay trên tài khoản giả, không có email xác nhận.
- **Đăng nhập bằng Google / Apple (L-14):** nút ở trang Đăng nhập → `startOAuthAction` (provider chưa bật → báo lỗi tiếng Việt; bật / tắt ở Dashboard hoặc `config.toml`) → trang của Google / Apple → `/auth/callback` (`exchangeCodeForSession`; tài khoản bị khóa → đăng xuất, `/login?error=locked`; lỗi → `/login?error=oauth`) → tài khoản đã có: `next` hoặc trang chính; tài khoản mới: `handle_new_user` tạo hồ sơ `signup_pending` (lấy họ tên, ảnh đại diện của Google / Apple) → `/register/complete` chọn SV / DN, điền ngành hoặc tên DN + người đại diện, đồng ý điều khoản → `complete_signup` (tạo `Company` cho DN, ghi đồng ý điều khoản, bỏ `signup_pending`) → làm mới JWT → trang chính. Email đã đăng ký bằng mật khẩu thì Supabase gộp vào tài khoản cũ. Chế độ dữ liệu mẫu: popup giả lập nhập email + họ tên.
- **Khóa / đổi vai trò (L-13):** admin dùng trang `/admin` (`admin_update_account`). Không tự khóa / tự đổi vai trò mình; tài khoản DN không đổi qua lại với vai trò khác; tài khoản chưa hoàn tất đăng ký chưa đổi được vai trò; SV còn ở trong nhóm (đang tham gia / được mời) hoặc còn kết nối cá nhân đang chờ / đang thực hiện thì chưa đổi vai trò; MSSV chỉ SV có (đổi vai trò khác thì xóa), 6–12 chữ số, không trùng. Tài khoản bị khóa: không đăng nhập được, lớp nối coi như khách, `is_staff()` / `is_admin()` sai ngay; có `SUPABASE_SECRET_KEY` thì khóa cả ở Supabase Auth (ban).
- **Xác nhận email / đặt lại mật khẩu:** link trong email → `/auth/confirm` nhận `?token_hash=…&type=…&next=…` (`verifyOtp`) hoặc `?code=…` (mẫu mặc định của Supabase, `exchangeCodeForSession`, S-03) → chuyển tới `next` qua `safeInternalPath`. Link sai / hết hạn → `/login?error=confirm` hoặc `/forgot-password?error=expired`. Link khôi phục trỏ tới `/reset-password`, **trang này chưa có** (L-12); lớp nối đã có `updatePasswordAction`.
- **Đăng nhập:** `signInWithPassword` → vai trò → `next` hoặc `ROLE_HOME`.
- **Quên mật khẩu:** luôn cùng một câu trả lời; link hiệu lực 15 phút (`otp_expiry = 900` áp dụng cho **mọi** link / mã gửi qua email, kể cả xác nhận đăng ký).

### 13.2 Bài đăng

```
Tạo bài ─trigger─► PostReview #1 = pending (hết hạn sau review_sla_days)
pending ─GV/admin duyệt─► approved                        (published_at = lần duyệt đầu, giữ nguyên về sau)
pending ─GV/admin từ chối (lý do post_rejection + ghi chú + allow_resubmit)─► rejected
pending ─cron quá hạn─► expired                           (frontend hiện "Bị từ chối", lý do "Quá hạn duyệt")
approved ─GV gỡ duyệt (bắt buộc lý do)─► rejected ;  rejected / expired ─GV duyệt lại─► approved   (T-01, lượt mới)
approved / đang ẩn ─người quản lý sửa nội dung─► lượt mới pending, tạm rời danh sách công khai (L-02)
rejected có allow_resubmit, expired ─gửi duyệt lại (hoặc sửa + "Lưu & gửi duyệt")─► lượt mới pending (lần gửi +1)
pending, chưa có kết nối ─người quản lý xóa─► xóa hẳn + một dòng PostDeletionLog (B-10)
```

- `Post.review_status` luôn là bản sao lượt duyệt mới nhất (`tg_review_after`). Lượt đã chốt không sửa được; mỗi bài chỉ 1 lượt đang chờ (`uq_postreview_one_pending`); giữ lịch sử mọi lượt.
- Sửa bài đang chờ duyệt: giữ nguyên lần gửi. Lần gửi > 1 báo mọi GV đang hoạt động (T-02).
- Ẩn (`hidden_at`) và xóa mềm (`deleted_at`) độc lập với trạng thái duyệt. Hiện lại bài đã ẩn → công khai ngay, không cần duyệt lại. Bài đã xóa mềm bị đóng băng, không ai sửa được (B-11).
- Frontend: "Đã ẩn" đọc từ `hidden_at`; `expired` hiện là "Bị từ chối" (L-01, `src/lib/mappers/posts.ts`).

### 13.3 Yêu cầu kết nối

```
pending ─bên nhận chấp nhận─► in_progress, phase = proposal_review
   │                              ├─DN từ chối proposal (lý do)─► rejected
   │                              └─DN phê duyệt─► phase = execution (tạo mốc 25/50/75/100)
   │                                    └─phía SV báo đủ 4 mốc, bấm "Hoàn tất giai đoạn thực hiện"─► phase = closing
   │                                          └─DN hoàn thành (complete_connection, bắt buộc 1–5 sao)─► completed
   │                              in_progress (mọi giai đoạn) ─DN hoặc phía SV hủy: lý do + ghi chú + biên bản─► cancelled
   ├─bên nhận từ chối (lý do + ghi chú)─► rejected
   ├─bên gửi rút─► withdrawn ("Đã rút", vẫn nằm trong danh sách)
   ├─bên gửi sửa─► pending (revision_no + 1, gia hạn phản hồi, báo bên nhận)
   └─cron, quá expires_at─► expired (frontend hiện như "Đã từ chối", lý do "Hết hạn phản hồi")
```

- **Chiều:** SV gửi = `team_to_company` (bên nhận: DN); DN gửi = `company_to_team` (bên nhận: SV cá nhân hoặc nhóm). Chiều đặt theo vai trò người gửi. Kết nối theo sản phẩm: `problem_id` rỗng, `item_id` có, chỉ DN gửi; bên nhận là nhóm sở hữu hoặc chính SV đăng sản phẩm cá nhân (`applicant_type = individual`).
- **Lời mời theo bài toán kèm sản phẩm (UC2, C-05):** `company_to_team` có cả `problem_id` và `item_id`. Bên nhận lấy theo sản phẩm như kết nối theo sản phẩm; trigger kiểm tra cả bài toán (của DN, mở nhận kết nối) lẫn sản phẩm (đã duyệt, đang hiện, nhóm chưa giải tán, chủ còn hoạt động). Phía SV đồng ý thì ghi được `team_info` (thông tin nhóm, ≤ 5000 ký tự; UC3); ngoài lúc đó không ai ghi được cột này.
- **Khi chấp nhận:** ghi `started_at`; `expected_end_at` = bắt đầu + `estimated_duration_days` (không có thì `default_project_days` = 70); `phase = proposal_review`; thêm `ConnectionParticipant` (thành viên đang hoạt động của nhóm hoặc SV cá nhân, đại diện DN, GVHD của sản phẩm giới thiệu); `BusinessProblem.solve_status = in_progress` (chỉ kết nối theo bài toán). Mốc tiến độ tạo lúc DN phê duyệt proposal.
- `completed` → `solve_status = solved`; `cancelled` / `rejected` → `open` (bài toán nhận kết nối lại).
- Một yêu cầu được chấp nhận thì các yêu cầu khác của cùng bài toán **không** tự bị từ chối; chúng không chấp nhận được nữa (`uq_cr_one_active_per_problem`) và hết hạn theo cron. Yêu cầu đang chờ của bài toán đã bị xóa cũng không chấp nhận được (B-11).
- Không gia hạn kết nối; không đổi đối tượng của yêu cầu (bài toán, nhóm, người gửi, chiều). Trạng thái cuối (`completed`, `cancelled`, `rejected`, `withdrawn`, `expired`) không đổi được nữa.
- Mỗi lần đổi trạng thái / giai đoạn có thông báo cho bên liên quan; yêu cầu gửi tới nhóm và thông báo cho phía SV đến **mọi** thành viên đang hoạt động (L-29).

### 13.4 Thành viên nhóm

```
(trưởng nhóm mời) ─► invited ─người được mời─► active | declined
                        ├─trưởng nhóm thu hồi─► revoked
                        └─cron quá hạn─► expired
active ─tự rời, hoặc trưởng nhóm xóa─► left
declined | revoked | expired | left ─trưởng nhóm mời lại─► invited
(chưa có dòng, hoặc trạng thái khác active) ─vào bằng mã tham gia─► active
```

- Người tạo nhóm tự là trưởng nhóm; mỗi nhóm đúng 1 trưởng nhóm đang hoạt động (`uq_team_one_leader`). Chỉ đổi `member_role` qua `transfer_team_leadership`.
- Trưởng nhóm phải chuyển quyền trước khi rời, trừ khi chỉ còn một mình: khi đó rời được và **nhóm giải tán** (xóa mềm, tắt mã tham gia, thu hồi lời mời đang chờ). Chặn giải tán khi nhóm còn yêu cầu đang chờ hoặc kết nối đang triển khai (T-07).
- Chỉ mời được tài khoản SV; lời mời hết hạn sau `team_invite_ttl_days`. Danh sách lời mời của frontend chỉ hiện lời mời đang chờ, chưa hết hạn (L-31; database giữ dòng `declined` để lưu lịch sử và mời lại).
- Liên kết mời `/groups/join?code=…` tạo theo địa chỉ trang đang chạy (T-08).
- Nhóm tối đa **10 thành viên** (U-50): mời khi thành viên đang hoạt động + lời mời đang chờ < 10; nhận lời mời, vào bằng mã khi thành viên < 10. Hiện chỉ kiểm ở giao diện và `src/api/groups.ts` (`GROUP_MAX_MEMBERS`); database chưa chặn, việc còn lại ở `docs/TRANG-THAI.md` mục 21 "U-50 (Supabase)".

### 13.5 Mốc tiến độ

- 4 mốc theo `default_milestones` ([25, 50, 75, 100]) tạo khi DN phê duyệt proposal. Phía SV báo `pending → completed` lần lượt theo `seq` ở giai đoạn `execution`; không mở lại, không sửa cấu trúc mốc (seq, %, tiêu đề).
- Tiến độ = % lớn nhất đã hoàn tất (view `ConnectionProgress`).
- DN ghi giải ngân `disbursement_amount_vnd` theo mốc, tổng ≤ kinh phí bài toán; kết nối theo sản phẩm không ghi giải ngân. Chưa có giao diện (D-05).

### 13.6 Việc định kỳ (pg_cron, giờ UTC)

| Job | Lịch | Việc |
|---|---|---|
| `uit_expire_overdue` → `app.expire_overdue()` | mỗi 15 phút | Hết hạn lượt duyệt bài, yêu cầu kết nối, lời mời nhóm |
| `uit_send_reminders` → `app.send_reminders()` | `0 1 * * *` (08:00 giờ VN) | Nhắc kết nối quá hạn dự kiến (mỗi `reminder_interval_days`); nhắc DN khi bài toán còn `problem_deadline_reminder_days` ngày |
| `uit_scan_connection_spam` → `app.scan_connection_spam()` | mỗi 5 phút | Quét yêu cầu kết nối có dấu hiệu spam (B-08) |

## 14. Quy tắc nghiệp vụ

| # | Quy tắc | Nơi kiểm tra |
|---|---|---|
| 1 | Đăng ký chỉ tạo student / company; tự tạo `Profile` (+ `Company` nếu có `company_name`, kèm người đại diện L-08); `contact_email` mặc định = email đăng ký (người đã đăng nhập thấy, khách không thấy). Tài khoản Google / Apple mới ở trạng thái chờ hoàn tất (L-14) | `handle_new_user`, `complete_signup` |
| 2 | 1 tài khoản DN = 1 `Company`; chủ phải có vai trò company | `Company.owner_id` unique, `tg_company_owner_role` |
| 3 | DN chỉ đăng bài toán; SV chỉ đăng project / product / paper | `tg_post_before_insert` |
| 4 | Sản phẩm của nhóm: người đăng là trưởng nhóm; tác giả = thành viên đang hoạt động tại thời điểm xem (không ghi `ItemMember`, L-18). Sản phẩm cá nhân (`team_id` null): SV nào cũng đăng, tác giả = người đăng. Không đổi cá nhân ↔ nhóm hay nhóm sở hữu sau khi đăng | `tg_item_before`, `create_portfolio_item` |
| 5 | Product / paper đứng riêng hoặc thuộc 1 project của cùng nhóm; project không có cha; sản phẩm cá nhân không có cha | `fk_item_parent`, `ck_item_parent_kind`, `ck_item_parent_team` |
| 6 | GVHD gắn được cho cả project / product / paper và phải là lecturer (L-26); `paper_application` chỉ cho paper; `project_form` chỉ cho project | `ck_item_*`, `tg_item_before` |
| 7 | Bài toán thuộc công ty của người đăng; hạn **từ hôm nay trở đi** (giờ VN); quy mô min ≤ max (mặc định 3–5) | `tg_problem_before`, `ck_team_size` |
| 8 | Nhãn đúng nhóm: bài đăng (field, skill, programming_language, technology); hồ sơ SV (skill, programming_language, technology, foreign_language); DN (field, technology, solution, industry) | `tg_check_tag_kind` |
| 9 | Kết nối theo bài toán: bài đã duyệt, không ẩn / xóa, còn hạn, `solve_status = open`. Theo sản phẩm: sản phẩm đã duyệt, đang hiện, chưa xóa; mỗi DN chỉ 1 yêu cầu đang chờ / đang thực hiện với cùng sản phẩm. Lời mời kèm sản phẩm (C-05) kiểm tra cả hai | `tg_cr_before_insert`, `uq_cr_product_open` |
| 10 | **Không** giới hạn số đề xuất đang chờ (đã bỏ `max_pending_applications`); thay bằng quét spam: ≥ `spam_max_requests` (5) yêu cầu trong `spam_window_minutes` (10) phút → `SpamReport`, báo admin; xác nhận spam = cảnh báo người gửi, không khóa tài khoản | `app.scan_connection_spam` (B-08) |
| 11 | Mỗi nhóm / mỗi SV chỉ 1 yêu cầu đang chờ cho cùng bài toán | `uq_cr_one_pending_per_team`, `uq_cr_one_pending_per_person` |
| 12 | Mỗi bài toán chỉ 1 kết nối đang thực hiện | `uq_cr_one_active_per_problem` |
| 13 | Mỗi SV chỉ tham gia 1 kết nối đang thực hiện. Kết nối nhóm được chấp nhận thì **mọi** thành viên đang hoạt động vào kết nối, nên một thành viên đang bận làm cả nhóm không nhận được kết nối mới. U-91: SV / trưởng nhóm gửi yêu cầu (`team_to_company`) bị chặn ngay khi gửi nếu chính mình / một thành viên đang bận; lời mời của DN không chặn lúc gửi. Giao diện hỏi `list_busy_members` (theo kết nối, theo nhóm mình thuộc, hoặc chính mình; chỉ trả tên) để cảnh báo trước khi gửi và khóa nút Chấp nhận / Đồng ý | `tg_participant_check`, `trg_cr_busy_check`, `app.busy_students` |
| 14 | Sản phẩm giới thiệu kèm đề xuất của SV phải là sản phẩm của nhóm mình hoặc sản phẩm cá nhân của chính mình (không áp cho lời mời của DN, C-05) | `tg_cr_before_insert` |
| 15 | DN gửi phải có thư ngỏ ≥ 10 ký tự (UC2: nội dung email mời làm thư ngỏ, có sẵn mẫu, DN sửa được) | `ck_cr_message` |
| 16 | Từ chối yêu cầu / từ chối proposal / hủy kết nối / từ chối bài bắt buộc lý do đúng ngữ cảnh (`ReasonOption.reason_context`) + ghi chú | `ck_cr_reason`, `ck_review_reject`, trigger |
| 17 | Hoàn thành: kết nối ở giai đoạn `closing` (đủ 4 mốc); bắt buộc đánh giá 1–5 sao của DN, kiểm tra ở cuối giao dịch; tên sản phẩm bàn giao không bắt buộc | `complete_connection`, constraint trigger (L-05) |
| 18 | Tổng giải ngân các mốc ≤ kinh phí bài toán | `tg_milestone_before` |
| 19 | Hủy kết nối đang triển khai phải có `Attachment` loại `termination_agreement` | `tg_cr_before_update` (L-16) |
| 20 | Tệp: MIME thuộc `post_attachment_allowed_mime` (tệp bài đăng, L-11) hoặc `attachment_allowed_mime` (tệp kết nối); dung lượng ≤ hạn mức theo loại; thuộc đúng 1 bài hoặc 1 kết nối; là tệp **hoặc** liên kết; đường dẫn nằm trong thư mục của đúng bài / kết nối | `tg_attachment_before`, `ck_att_*`, service |
| 21 | Thời hạn phản hồi kết nối: 7 ngày kể từ ngày gửi (`connection_default_ttl_days`), người gửi không chọn (U-54; lớp nối luôn gửi giá trị mặc định). Database còn nhận mọi giá trị thuộc `connection_ttl_options_days` (service kiểm danh sách; trigger chặn ngoài khoảng (bây giờ, lựa chọn lớn nhất + 1 giờ]) | service `createConnectionRequest`, `tg_cr_before_insert` |
| 22 | Đánh giá kết nối chỉ khi đã hoàn thành, mỗi bên 1 lần; phía DN bắt buộc (qua `complete_connection`), phía SV tùy chọn | `tg_review_conn_before`, `uq_review_side` |
| 23 | Người dùng chỉ đổi được `read_at` của thông báo | `tg_notification_guard` |
| 24 | Tên nhóm không trùng (không phân biệt hoa thường, có / không dấu) | `uq_team_name_active` |
| 25 | Người cuối cùng rời nhóm thì nhóm giải tán; chặn khi còn yêu cầu đang chờ / kết nối đang triển khai | `tg_teammember_before`, `tg_team_dissolve` (T-07) |
| 26 | `Post.search_owner` chỉ hệ thống ghi | `tg_post_owner_lock` (U-07) |
| 27 | Email kèm thao tác kết nối (C-06): mỗi kết nối tối đa 1 email mỗi loại (`request`, `accept`, `reject`). Email yêu cầu do chính người gửi yêu cầu viết, khi yêu cầu còn chờ; email đồng ý / từ chối do chính người vừa phản hồi (không áp cho từ chối proposal). Nội dung 10–3000 ký tự (email từ chối của SV làm luôn ghi chú lý do nên ≤ 2000); 1–50 người nhận, đều thuộc kết nối, có ít nhất một người của bên còn lại | `tg_cm_before_insert`, `uq_cm_kind`, `ck_cm_body`, `ck_cm_recipients` |
| 28 | `ConnectionRequest.team_info` chỉ ghi khi phía SV đồng ý lời mời của DN (`pending` → `in_progress`, `company_to_team`) | `tg_cr_team_info`, `ck_cr_team_info` |
| 29 | Gỡ hẳn yêu cầu (UC1, tải proposal lỗi): người gửi, yêu cầu còn chờ, tạo chưa quá 15 phút, chưa có tệp đính kèm; xóa luôn email và thông báo của yêu cầu. Yêu cầu khác dùng **Rút yêu cầu** (giữ lịch sử) | `discard_connection_request` |
| 30 | UC1 bắt buộc hồ sơ proposal và mô tả ý tưởng (≥ 20 ký tự); UC3 bắt buộc thông tin nhóm khi đồng ý lời mời. Proposal tải lên sau khi tạo yêu cầu nên chỉ kiểm ở giao diện và `src/api` (D-17); mô tả ý tưởng kiểm thêm ở lớp nối (`connectionIdeaSchema`) | `connect-problem-modal.tsx`, `src/api/connections.ts`, `src/server/bridge/actions.ts` |
| 31 | Bài vào lượt duyệt (`PostReview` chờ duyệt, không do GV tự tạo, bài chưa xóa) phải đủ: **lĩnh vực** (nhãn `field`) và ≥ 1 nhãn công nghệ / kỹ năng (`technology`, `skill`, `programming_language`); sản phẩm: **kết quả nổi bật**; bài toán: **quyền lợi** và **kết quả mong đợi**. Thiếu → 23514 "Bài đăng còn thiếu: …". Kiểm tra cuối giao dịch (RPC ghi bài trước, nội dung sau) và trong `update_post`; Zod kiểm tra cùng luật | `app.post_missing_fields`, `trg_review_require_content`, `update_post` (L-28) |
| 32 | Ngành phải có trong danh mục `Major`; khoa của SV luôn theo ngành | `trg_profile_major` (L-09) |

## 15. Tham số hệ thống (`SystemSetting`)

Đọc trong SQL bằng `app.setting_int(key, mặc_định)` / `app.setting_json(key)`; trong TypeScript qua `src/lib/queries/catalog.ts` (`getConnectionTtlOptions`, `getAttachmentLimits`). Giá trị dự phòng trong code (`DEFAULT_POST_MAX_MB`, `DEFAULT_CONNECTION_MAX_MB`, `[3, 7, 14, 30]`, `HOME_FEW_POSTS`) phải khớp bảng. Chỉ admin sửa được; giá trị mới có hiệu lực ngay, **trừ** hạn mức của bucket Storage (chỉ đọc một lần lúc migration tạo bucket: muốn đổi phải sửa `SystemSetting` **và** thêm migration cập nhật `storage.buckets.file_size_limit`, `allowed_mime_types`).

| Khóa | Mặc định | Dùng cho |
|---|---|---|
| `review_sla_days` | 7 | Hạn GV duyệt một lượt gửi |
| `team_invite_ttl_days` | 7 | Hạn lời mời vào nhóm |
| `connection_ttl_options_days` | [3, 7, 14, 30] | Các lựa chọn thời hạn phản hồi yêu cầu kết nối |
| `connection_default_ttl_days` | 7 | Thời hạn phản hồi mặc định |
| `default_milestones` | [25, 50, 75, 100] | Mốc tạo khi DN phê duyệt proposal (giai đoạn 1 là [50, 75, 100]) |
| `default_project_days` | 70 | Hạn dự kiến khi bài toán không ghi thời lượng |
| `reminder_interval_days` | 7 | Chu kỳ nhắc kết nối quá hạn |
| `problem_deadline_reminder_days` | 7 | Nhắc DN trước hạn bài toán |
| `post_attachment_max_mb` | 10 | Dung lượng tệp bài đăng |
| `connection_attachment_max_mb` | 20 | Dung lượng tệp kết nối (proposal PDF / DOCX / PPTX, C-05) |
| `attachment_allowed_mime` | PDF, JPG, PNG, DOCX, XLSX, PPTX, ZIP | Loại tệp kết nối được phép (trigger + bucket `connection-attachments`) |
| `post_attachment_allowed_mime` | PDF, JPG, PNG (L-11) | Loại tệp bài đăng được phép (trigger + bucket `post-attachments`) |
| `avatar_max_mb` | 1 | Ảnh đại diện / logo (bucket `avatars`) |
| `spam_window_minutes` | 10 | Cửa sổ thời gian khi quét spam |
| `spam_max_requests` | 5 | Số yêu cầu trong cửa sổ để bị coi là spam |
| `home_few_posts` | 20 | Mức dữ liệu của nền tảng (U-41): bảng `Post` (không tính bài đã xóa mềm) dưới số dòng này → giao diện "ít dữ liệu" ở trang chủ, trang Bài toán / Sản phẩm; chưa có dòng nào → "mới lập". Dự phòng trong code: `HOME_FEW_POSTS` (`src/api/home.ts`) |
| `terms_version`, `privacy_version` | "1.0" | Phiên bản điều khoản người dùng đã đồng ý |

Đã xóa: `max_pending_applications` (B-08).

## 16. Dữ liệu, tìm kiếm, tệp, thông báo, thời gian

**Dữ liệu**
- Xóa mềm: `Post.deleted_at`, `StudentTeam.deleted_at`. Không xóa cứng bài (trừ bài chờ duyệt chưa có kết nối, B-10), nhóm, kết nối. Rút yêu cầu = trạng thái `withdrawn`, không xóa dòng.
- Mức dữ liệu của nền tảng (U-41): `empty` (mới lập) = bảng `Post` chưa có dòng nào, `few` (ít) = dưới `home_few_posts` (20) dòng, `many` (nhiều) = còn lại; đếm mọi loại bài, mọi trạng thái duyệt, bỏ bài đã xóa mềm. Khách không đọc được bài chưa duyệt và kết nối nên RPC `platform_scale()` (mức) và `home_overview()` (mức + số liệu trang chủ: bài toán đang mở, sản phẩm công khai và theo khoa, kết nối đã chấp nhận, tối đa 24 DN đã hợp tác, tối đa 12 dự án tiêu biểu = kết nối hoàn thành được DN chấm 5 sao hoặc `is_showcase`) chạy `SECURITY DEFINER`, cấp cho `anon` + `authenticated`, chỉ trả số đếm và trường trang chủ cần (không email, số điện thoại, đề xuất, tệp). Hàm nội bộ `app.platform_scale()` không cấp cho client. Cảm nhận, thành tích ở trang chủ vẫn là nội dung tĩnh (`src/constants/home.ts`) chọn theo mức.
- `updated_at` do `tg_set_updated_at` cập nhật (bỏ qua thay đổi chỉ ở `view_count`, `search_tsv`, `search_owner`).
- Danh mục khởi tạo trong migration: 7 khoa, 12 ngành (`Major`, L-09), 14 lý do, nhãn (lĩnh vực: `20261211000002` U-83, `20261211000003` U-86), các khóa `SystemSetting`; bổ sung bằng `on conflict do nothing`.
- **Lĩnh vực và công nghệ (U-86, thay danh sách của U-83)**, gợi ý ở form đăng bài toán / sản phẩm và bộ lọc trang danh sách (`FIELD_CATALOG` / `FIELDS`, `SKILL_GROUPS` / `SKILLS` trong `src/constants/options.ts`). Giao diện chỉ hiện tên; mô tả và nhóm để quản lý dữ liệu.
  - **Lĩnh vực** (12, danh mục cố định ở bảng `Tag`, `tag_kind = 'field'`; tên ngoài danh mục bị chặn "Lĩnh vực … không có trong danh mục", nên thêm / đổi tên phải có migration và sửa `FIELD_CATALOG` cùng lúc):

    | Lĩnh vực | Mô tả (quản lý dữ liệu) |
    |---|---|
    | Trí tuệ nhân tạo (AI) | AI, Deep Learning, Generative AI |
    | Dữ liệu & Phân tích | Data Science, Data Analytics, Big Data |
    | Khoa học máy tính | Algorithms, Distributed Computing |
    | Phát triển phần mềm | Software Engineering, Software Development |
    | Web / Mobile | Website, Web Application, Mobile Application |
    | An toàn thông tin | Cybersecurity, Network Security |
    | Thị giác máy tính | Computer Vision, Image Processing |
    | Xử lý ngôn ngữ tự nhiên | NLP, Language Models |
    | Hệ nhúng & IoT | Embedded Systems, Internet of Things |
    | Robotics & Tự động hóa | Robotics, Autonomous Systems |
    | Điện toán đám mây & DevOps | Cloud Computing, DevOps, Infrastructure |
    | Blockchain & Fintech | Blockchain, Smart Contracts, Financial Technology |

    Migration `20261211000003` đổi tên tại chỗ (giữ id, bài cũ theo tên mới) "Trí tuệ nhân tạo" → "Trí tuệ nhân tạo (AI)", "Kỹ thuật phần mềm" → "Phát triển phần mềm", "Robot & Tự động hóa" → "Robotics & Tự động hóa"; thêm "Khoa học máy tính"; tắt (`is_active = false`, không xóa) 7 lĩnh vực của U-83 không còn dùng (Mạng máy tính & Viễn thông, Hệ thống thông tin doanh nghiệp, Thương mại điện tử, Thiết kế UI/UX, Game & Đồ họa máy tính, Công nghệ giáo dục, Y tế số): bài cũ vẫn hiện lĩnh vực đó, bài mới / bài sửa không chọn được. Seed `01_demo` (bộ demo, sinh từ `src/api/mock/seed.ts`) dùng 6 lĩnh vực: Trí tuệ nhân tạo (AI), Dữ liệu & Phân tích, Web / Mobile, An toàn thông tin, Hệ nhúng & IoT, Thị giác máy tính, công nghệ còn có nhãn cũ ("Data", "NLP", "LLM"…). Bài sinh thêm của bộ small / large (`02_bulk_lib`, U-90) dùng đủ 12 lĩnh vực và chỉ công nghệ trong danh sách dưới đây (bảng `seed_bulk.skill` chép đúng `SKILL_GROUPS`: sửa danh sách thì sửa cả hai nơi); hồ sơ sinh viên của hai bộ này cũng chỉ lấy công nghệ trong danh sách.
  - **Công nghệ / kỹ năng** (ô "Công nghệ sử dụng" của sản phẩm, "Kỹ năng mong muốn" của bài toán, bộ lọc "Công nghệ"; gợi ý, người dùng gõ thêm được, chưa có nhãn thì `app.ensure_tag` tự tạo nhãn `technology`), 76 mục chia 7 nhóm:
    - AI & Machine Learning: Machine Learning, Deep Learning, Generative AI, Large Language Models (LLM), Natural Language Processing (NLP), Computer Vision, Reinforcement Learning, MLOps
    - Programming Languages: Python, Java, JavaScript, TypeScript, C, C++, C#, PHP, Go, Rust, Kotlin, Swift, R, SQL
    - Frameworks & Libraries: PyTorch, TensorFlow, Keras, Scikit-learn, OpenCV, Hugging Face, LangChain, React, Next.js, Vue.js, Angular, Node.js, Django, FastAPI, Spring Boot, .NET, Flutter, React Native
    - Data & Database: Pandas, NumPy, Apache Spark, Apache Kafka, Hadoop, PostgreSQL, MySQL, MongoDB, Redis, Elasticsearch
    - Cloud, DevOps & Infrastructure: Docker, Kubernetes, Git, GitHub, GitLab, Linux, AWS, Microsoft Azure, Google Cloud Platform, CI/CD, Terraform
    - Security & Blockchain: Network Security, Ethical Hacking, Penetration Testing, Cryptography, Solidity, Ethereum, Smart Contracts
    - Embedded, IoT & Robotics: Arduino, ESP32, Raspberry Pi, ROS / ROS 2, NVIDIA Jetson, Microcontrollers, PLC, Computer Hardware

    Nhãn công nghệ cũ ngoài danh sách (seed còn "Web", "Data", "Security", "Cloud", "IoT", "RAG"…) vẫn giữ trên bài và vẫn hiện; chỉ không còn trong gợi ý và bộ lọc.
- Bảng `ItemMember` đã xóa (D-09, migration `20261210000005`): tác giả sản phẩm nhóm là thành viên đang hoạt động (L-18).
- `PostDeletionLog` (chỉ chủ đọc, không ai sửa): lịch sử bài chờ duyệt đã xóa hẳn. `SpamReport`: chỉ GV / admin đọc, cập nhật.

**Tìm kiếm**
- `Post.search_tsv` là cột sinh `to_tsvector('simple', app.f_unaccent(title || ' ' || summary || ' ' || search_owner))`, index GIN `ix_post_search`.
- `search_owner` = tên chủ bài (U-07): bài toán → tên DN; sản phẩm của nhóm → tên nhóm + họ tên thành viên đang hoạt động (tài khoản còn `is_active`); sản phẩm cá nhân → họ tên người đăng (nếu tài khoản còn hoạt động). Trigger tính lại khi đổi tên DN / nhóm / SV, khóa / mở tài khoản, vào / rời nhóm; không đổi `updated_at`. Hàm: `app.post_owner_texts(uuid[])`, `app.refresh_post_owner(uuid[])` (chỉ cập nhật dòng thay đổi).
- Frontend: `normalizeKeyword()` (bỏ dấu, ký tự đặc biệt) → `prefixTsQuery()` → `textSearch('search_tsv', 'tu1:* & tu2:*', { config: 'simple' })`: mọi từ khớp theo **tiền tố** (D-03), gõ dở "Nguy", "h" vẫn ra kết quả; index GIN vẫn dùng được (bộ large: `h:*` trang đầu 0,14 ms, đếm 45.668 bài 25 ms). Ô tìm của trang Bài toán / Sản phẩm tự lọc sau khi ngừng gõ 0,4 giây. Trang Duyệt bài dùng chung cột này. Chế độ dữ liệu mẫu (`src/api/problems.ts`, `products.ts`) khớp chuỗi con của tiêu đề, tóm tắt, tên DN / nhóm / tác giả.
- Lọc nhiều nhãn: bài có **ít nhất một** nhãn đã chọn trong cùng một ô lọc; giữa các ô (Lĩnh vực, Công nghệ, Trạng thái / Phân loại) là **và**. Lĩnh vực (`fields`) và Công nghệ (`skills`; giao diện trước ghi "Kỹ năng") chọn được nhiều giá trị (U-19).
- U-84: bộ lọc so nhãn theo **slug** (`tagSlug` ở `src/lib/format.ts`, cùng cách tính với `app.slugify`), như lúc đăng bài `app.ensure_tag` gắn nhãn theo slug: "python", "PYTHON" khớp nhãn "Python"; trước đây so tên chính xác nên nhãn công nghệ do người đầu tiên gõ khác hoa thường (vd "kubernetes") không lọc ra được. Chế độ dữ liệu mẫu so cùng cách (`hasAnyTag`). Ở form, ô Lĩnh vực chỉ chọn trong danh mục (`TagInput strict`); ô công nghệ gõ trùng một gợi ý (khác hoa thường, dấu) luôn lưu đúng tên gợi ý, kể cả khi rời ô.
- U-86: tên trong danh mục dạng "Tên (Viết tắt)" hoặc "A / B" (có khoảng trắng hai bên "/") khớp cả nhãn chỉ ghi một phần (`tagSlugs`, `canonicalTag` ở `src/lib/format.ts`): lọc "Large Language Models (LLM)" ra cả bài gắn nhãn "LLM", "Natural Language Processing (NLP)" ↔ "NLP", "ROS / ROS 2" ↔ "ROS", lĩnh vực "Trí tuệ nhân tạo (AI)" ↔ "Trí tuệ nhân tạo" (bộ nhớ trình duyệt của chế độ dữ liệu mẫu). "CI/CD" không tách. Ở form, gõ "NLP" lưu thành "Natural Language Processing (NLP)"; mở bài cũ để sửa hay mở lại bản nháp thì tên cũ đổi sang tên trong danh mục (`canonicalTags`).
- Trang vượt quá số trang (kết quả vừa ít đi): `catalog()` bắt `PGRST103`, trả trang rỗng kèm tổng số; giao diện lùi về trang cuối (D-14).

**Tệp**
- Bucket private `post-attachments` (10 MB, JPG / PNG / PDF theo form đăng bài, L-11), `connection-attachments` (20 MB, 7 loại; form đề xuất nhận PDF / DOCX / PPTX, C-05); bucket công khai `avatars` (1 MB, JPG / PNG / WEBP, mỗi người chỉ ghi vào `{user_id}/`). Ô chọn tệp (`file-dropzone.tsx`) kiểm tra đuôi tệp và dung lượng trước khi tải lên, kể cả khi kéo thả.
- Policy Storage kiểm quyền theo thư mục đầu tiên (`app.path_uuid`), cùng quy tắc với bảng `Attachment`; service kiểm tra đường dẫn bắt đầu bằng `{id cha}/`.
- Tải lên: trình duyệt tải thẳng lên Storage (tránh giới hạn kích thước body của Server Action) rồi gọi `recordAttachmentAction`.
- Tải xuống: `/attachments/[id]` → RPC `attachment_link` kiểm quyền → signed URL **60 giây** tạo bằng phiên người xem (policy Storage kiểm lại). Khách gặp tệp không công khai → `/login?next=<trang bài>`. Khách đọc được dòng `Attachment` của bài xem được (tên, loại, dung lượng, `is_public`), không có `storage_path`, `external_url`.
- Xóa hẳn bài chờ duyệt thì service xóa luôn tệp trên Storage (Storage không tự xóa theo database).

**Thông báo**
- Bảng `Notification` vừa là chuông trong web vừa là hàng đợi email (`email_status`; **chưa có bộ gửi email**, D-06). Chỉ tạo qua `app.notify()`; chống gửi trùng bằng `(recipient_id, type, dedupe_key)`, vd `milestone_50`, `deadline_<ngày>`.
- `category` tự suy từ `type`: `review`, `connection`, `group` (đổi tên từ `team`), `system` (gồm `problem_deadline_approaching`).
- `link_path` do `app.notification_link` tính khi tạo (bỏ qua đường dẫn trigger truyền vào); frontend dùng làm `href`:

| Loại thông báo | Đường dẫn |
|---|---|
| `connection_*` | `/connections?open=<connection_id>`: mở thẳng popup (U-01). Thêm `&tab=progress` (chấp nhận, duyệt proposal, cập nhật tiến độ, hoàn tất thực hiện, nhắc quá hạn) hoặc `&tab=description` (từ chối, hủy, từ chối proposal, sửa thông tin, hoàn thành); loại khác mở tab mặc định |
| `review_approved`, `review_rejected`, `review_expired` | `/problems/<post_id>` hoặc `/products/<post_id>` (U-02); bài đã xóa hẳn: giữ đường dẫn truyền vào |
| `review_submitted`, `review_resubmitted` | `/review?highlight=<post_id>` (trang chưa đọc `highlight`) |
| `problem_deadline_approaching` | `/problems/<post_id>` |
| `team_invitation_received` | `/groups?tab=invites` |
| `team_*` khác | `/groups?open=<team_id>` (trang chưa đọc `open`) |

- Ô vuông bên trái thông báo (`toNotification`, `src/lib/mappers/connections.ts`): `OK` success (`review_approved`, `connection_proposal_approved`, `connection_execution_done`); `TC` danger (`review_rejected`, `connection_rejected`, `connection_proposal_rejected`, `connection_cancelled`, `connection_expired`); `CD` warning (`review_expired`, `review_submitted`, `review_resubmitted`, `problem_deadline_approaching`, `connection_overdue_reminder`); `KN` info (`connection_received`, `connection_accepted`, `connection_withdrawn`, `connection_progress`, `connection_updated`); `HT` success (`connection_completed`); `NH` info (`team_*`); loại khác `HT` neutral.
- Realtime (`realtime-notifications.tsx`): kênh `postgres_changes` (INSERT trên `Notification`, lọc `recipient_id`; RLS vẫn áp dụng) → thông báo nổi + `refresh()` (tải lại dữ liệu của tôi, cập nhật số chưa đọc). Chưa có bước đếm lại khi mất kết nối Realtime rồi quay lại tab (D-12).

**Email của thao tác kết nối (C-06, UC1–UC3)**
- Bảng `ConnectionMail`: loại (`request`, `accept`, `reject`), người gửi, nội dung người dùng viết, `recipient_ids` (id hồ sơ; DN = chủ tài khoản), trạng thái `pending` → `sent` / `failed`, số lần thử. Không lưu địa chỉ email: tra lúc gửi. Các bên của kết nối đọc được (tab Mô tả, mục **Email thông báo**).
- Gửi bằng `src/lib/mail/connection-mail.ts` (nodemailer, `src/lib/mail/mailer.ts`) ngay sau thao tác, chạy ở server: đọc email chờ gửi **của chính người gọi** bằng phiên của họ (RLS), rồi dùng secret key (`src/lib/supabase/admin.ts`) chỉ để tra địa chỉ người nhận và ghi trạng thái gửi; giữ chỗ bằng `attempts` để hai lần gọi không gửi trùng; tối đa 5 lần thử. Không trả địa chỉ email về trình duyệt.
- Một email SMTP cho mỗi dòng: **To** = người nhận ở bên còn lại, **Bcc** = người cùng phía người gửi (bản sao), **Reply-To** = email của người gửi. Địa chỉ: DN → `Company.contact_email`; SV → `Profile.contact_email`; chưa có thì email đăng nhập. Tiêu đề `[UIT Connect] …`. Cuối email hệ thống thêm: tên bài toán / sản phẩm, liên hệ của SV gửi (họ tên, email, điện thoại), thông tin nhóm (email đồng ý), thông tin liên hệ của DN (khi DN gửi, UC2), đường dẫn: lời mời của DN → `/problems/<id>` (UC3), còn lại → `/connections?open=<id>` (ghép với `NEXT_PUBLIC_SITE_URL`).
- Chưa đặt `SMTP_HOST` hoặc `SUPABASE_SECRET_KEY`: email giữ **Chờ gửi**, giao diện báo; gửi lỗi: **Gửi lỗi**. Thao tác chính (tạo / phản hồi kết nối) vẫn thành công; người gửi bấm **Gửi lại** ở chi tiết kết nối (chưa có job tự gửi lại, D-16). Chế độ dữ liệu mẫu không gửi email (ghi nhận Đã gửi).

**Thời gian**
- Lưu UTC, database giữ múi giờ UTC. "Hôm nay": SQL `app.today_vn()` = `(now() at time zone 'Asia/Ho_Chi_Minh')::date`; ứng dụng `src/lib/time.ts`; hiển thị `formatDate` / `formatDateTime` theo `Asia/Ho_Chi_Minh` bất kể máy người dùng ở múi giờ nào.
- Ngày (`deadline_on`) trao đổi dạng `YYYY-MM-DD` theo lịch VN; thời điểm (`timestamptz`) dạng ISO có múi giờ. Lịch cron viết theo UTC, ghi giờ VN bên cạnh.

## 17. Hợp đồng ghi dữ liệu

Frontend không ghi thẳng: `src/api/*.ts` → `src/server/bridge/actions.ts` → `src/lib/services/*`, chạy bằng **phiên của người dùng**. Ngoại lệ duy nhất: tải tệp lên Storage. `create_*` và `update_post` là SECURITY INVOKER: chỉ gom nhiều INSERT / UPDATE vào một giao dịch, RLS + trigger áp dụng như ghi từng bảng.

**Bài đăng**

| Thao tác | Lệnh | Ai / điều kiện |
|---|---|---|
| Tạo project / product / paper | `rpc('create_portfolio_item', { p })`: `post_type`, `team_id`, `parent_id`, `title`, `summary`, `description`, `advisor_id`, `links`, `tag_names{fields,techs}`, `highlights` | Có `team_id`: trưởng nhóm. Không gửi `team_id` (hoặc rỗng): sản phẩm cá nhân, không có `parent_id` |
| Tạo bài toán | `rpc('create_business_problem', { p })`: `title`, `summary`, `description`, `collaboration_type` (enum), `deadline_on`, `team_size_min/max`, `tag_names`, `requirements`, `deliverables`, `benefits` | DN có `Company` |
| Sửa nội dung | `rpc('update_post', { p_post, p })`; `p.resubmit = true` = "Lưu & gửi duyệt" | Người quản lý bài; quy tắc lượt duyệt ở mục 13.2 |
| Gửi duyệt lại | INSERT `PostReview (post_id, submitted_by)` | Người quản lý bài; trigger đánh số lần gửi, chặn khi bài đang chờ / đã duyệt / bị từ chối không cho gửi lại / đã xóa |
| Duyệt / từ chối / gỡ duyệt / duyệt lại | `rpc('review_post', { p_post, p_decision: 'approve' \| 'reject', p_reason_option_id, p_reason_note, p_allow_resubmit })` | GV, admin. Từ chối (kể cả gỡ duyệt) bắt buộc lý do `post_rejection` + ghi chú |
| Ẩn / hiện | UPDATE `Post.hidden_at` | Người quản lý bài |
| Xóa | Bài chờ duyệt, chưa có kết nối: `rpc('delete_pending_post', { p_post })` (xóa hẳn, ghi `PostDeletionLog`, trả danh sách `storage_path` để service xóa tệp). Bài khác: UPDATE `Post.deleted_at` | Người quản lý bài |
| Lượt xem | `rpc('increment_post_view', { p_post })` | Ai cũng được (bài công khai) |

**Nhóm**

| Thao tác | Lệnh | Ai |
|---|---|---|
| Tạo nhóm | INSERT `StudentTeam (name, description, team_type, created_by)` | SV (trigger thêm người tạo làm trưởng nhóm) |
| Mời / mời lại | INSERT `TeamMember (team_id, profile_id, membership_status='invited', invited_by)`; người đã từ chối / hết hạn / rời: UPDATE `membership_status='invited'` | Trưởng nhóm; chỉ mời SV |
| Nhận / từ chối lời mời | UPDATE `membership_status` = `active` / `declined` | Người được mời, khi lời mời còn hạn |
| Thu hồi lời mời / xóa thành viên | UPDATE `membership_status` = `revoked` / `left` | Trưởng nhóm |
| Rời nhóm | UPDATE `membership_status='left'` | Thành viên (mục 13.4) |
| Chuyển trưởng nhóm | `rpc('transfer_team_leadership', { p_team, p_new_leader })` | Trưởng nhóm |
| Mã tham gia | Bật / tắt: UPDATE `StudentTeam.join_code`; xem: `rpc('get_team_join_code', { p_team })`; vào nhóm: `rpc('join_team_by_code', { p_code })` | Trưởng nhóm / SV |
| Tìm sinh viên | `rpc('search_students', { p_query, p_limit })`: tên có / không dấu, đúng MSSV, hoặc đúng email đăng nhập (không phân biệt hoa thường); không trả email (L-30) | SV |

**Hồ sơ**

| Thao tác | Lệnh | Ai |
|---|---|---|
| Hồ sơ SV + kỹ năng + kinh nghiệm + thành tích | `rpc('save_student_profile', { p })`: một giao dịch; phần nào không gửi thì giữ nguyên (T-04) | Chính SV |
| Hồ sơ DN | INSERT / UPDATE `Company` | Chủ DN |
| Ảnh đại diện / logo | Tải lên bucket `avatars` tại `{user_id}/…` (≤ 1 MB, JPG / PNG / WEBP) rồi lưu URL | Chính người dùng (giao diện chưa có nút, T-05) |

**Kết nối** ("phía SV" = SV của kết nối cá nhân, hoặc trưởng nhóm hiện tại với kết nối nhóm)

| Thao tác | Lệnh | Ai / điều kiện |
|---|---|---|
| Gửi / mời | INSERT `ConnectionRequest` (`id` sinh sẵn, `problem_id` và / hoặc `item_id`, `applicant_type`, `team_id` hoặc `applicant_id`, `direction`, `requested_by`, `message`, `context_goal`, `technical_proposal`, `resources_support`, `expires_at`) | Mục 12.4, 14. Kết nối tới sản phẩm cá nhân: trigger đặt `applicant_type = individual`, `applicant_id` = người đăng. Lời mời của DN có `item_id` (C-05): trigger lấy bên nhận theo sản phẩm |
| Gỡ yêu cầu vừa gửi | `rpc('discard_connection_request', { p_id })` | Người gửi (quy tắc 29) |
| Email kèm thao tác | INSERT `ConnectionMail (connection_id, kind, sender_id, body, recipient_ids)`, rồi server gửi (mục 16) | Quy tắc 27 |
| Sửa yêu cầu đang chờ | `rpc('update_connection_request', { p_id, p })`: tăng `revision_no`, gia hạn phản hồi, báo bên nhận (loại `connection_updated`) | Bên gửi |
| Chấp nhận / từ chối | UPDATE `status` = `in_progress` (→ `proposal_review`; đồng ý lời mời của DN kèm `team_info`) / `rejected` + `reason_option_id`, `reason_note` (lý do `connection_rejection`) | Bên nhận |
| Rút | UPDATE `status='withdrawn'` | Bên gửi, khi đang chờ |
| Phê duyệt / từ chối proposal | UPDATE `phase='execution'` (tạo 4 mốc) / `status='rejected'` + lý do | DN |
| Báo cáo mốc | UPDATE `ConnectionMilestone.status='completed'`, lần lượt theo thứ tự | Phía SV |
| Hoàn tất giai đoạn thực hiện | UPDATE `phase='closing'` khi đủ 4 mốc | Phía SV |
| Giải ngân theo mốc | UPDATE `ConnectionMilestone.disbursement_amount_vnd` | DN (không với kết nối theo sản phẩm) |
| Hoàn thành | `rpc('complete_connection', { p_id, p_rating, p_comment, p_deliverable_name, p_outcome_summary })`: trạng thái + đánh giá trong một giao dịch | DN, ở giai đoạn `closing` |
| Đánh giá DN | INSERT `ConnectionReview (reviewer_side='team')` | Phía SV, sau khi hoàn thành |
| Hủy | UPDATE `status='cancelled'` + lý do `connection_cancellation` + ghi chú; **phải có** tệp `termination_agreement` | DN hoặc phía SV, khi đang triển khai |

**Tệp, thông báo, spam, đăng nhập**

| Thao tác | Lệnh | Ai |
|---|---|---|
| Tải tệp lên | Trình duyệt tải vào `post-attachments` / `connection-attachments` tại `{post_id hoặc connection_id}/{uuid}-{tên tệp}`, rồi Server Action INSERT `Attachment` (trigger kiểm MIME + dung lượng) | Người quản lý bài / các bên của kết nối |
| Tải tệp xuống | `rpc('attachment_link', { p_id })` rồi signed URL 60 giây (mục 16) | Mục 12.4 |
| Xóa tệp trong Storage | `storage.remove` | Chỉ người đã tải tệp lên |
| Đánh dấu đã đọc | UPDATE `Notification.read_at` | Người nhận |
| Hoàn tất đăng ký Google / Apple | `rpc('complete_signup', { p })`: `role` (`student` \| `company`), `full_name` (DN: người đại diện), `accepted_terms`, `phone`; SV: `major`, `cohort`; DN: `company_name`, `website` | Chính tài khoản đang `signup_pending` (L-14) |
| Quản trị tài khoản | `rpc('admin_list_accounts', { p_query, p_role, p_status: 'active' \| 'locked' \| 'pending', p_limit ≤ 60, p_offset })`, `rpc('admin_update_account', { p_user, p: { role?, is_active?, student_code? ('' = xóa) } })` | Admin đang hoạt động (L-13) |
| Quét spam ngay / danh sách / xử lý | `rpc('scan_connection_spam')`, `rpc('list_spam_reports', { p_status })`, `rpc('resolve_spam_report', { p_id, p_status: 'dismissed' \| 'confirmed', p_note })` | GV, admin |
| Claim vai trò | `public.custom_access_token_hook` gắn `user_role` vào JWT (và `signup_pending: true` khi tài khoản chưa hoàn tất đăng ký, L-14); Supabase Auth gọi bằng role `supabase_auth_admin`, được cấp quyền đọc cột `id, role, is_active, signup_pending` của `Profile` và USAGE trên schema `extensions` (S-01) | Supabase Auth |

Views (`security_invoker`, theo RLS của người xem): `"ModerationQueue"` (tên chủ bài = tên SV với sản phẩm cá nhân), `"ConnectionDashboard"` (nối LEFT với bài toán; tiêu đề = tên bài toán hoặc tên sản phẩm), `"FieldInterest"`, `"ConnectionProgress"`.

## 18. UCAI

### 18.1 Chức năng

- Trợ lý AI viết **Mô tả tóm tắt** (1 câu, tối đa khoảng 160 ký tự) trong form đăng bài toán và đăng sản phẩm, từ một trong hai nguồn. U-81: chỉ có **một nút** (**UCAI tóm tắt** khi ô còn trống, **Tóm tắt lại** khi đã có chữ; bỏ nút "Từ tệp PDF"): có tệp PDF chọn từ máy thì tóm tắt nội dung tệp, không đọc được tệp mà ô mô tả đủ 20 ký tự thì tóm tắt ô mô tả, không có tệp thì tóm tắt ô mô tả. Cách tóm tắt không đổi: mô hình AI nếu đã cấu hình và còn hạn mức, không thì trích câu (18.3).
  - **Ô mô tả:** tự tóm tắt khi rời ô mô tả mà ô tóm tắt còn trống.
  - **Tệp PDF đính kèm** (tệp chọn từ máy ở form, kể cả tệp mở lại từ bản nháp, U-80; nhiều tệp thì nối chữ các tệp theo thứ tự); ô tóm tắt còn trống mà người dùng thêm tệp PDF thì tự tóm tắt từ tệp. Trình duyệt rút chữ (`src/lib/ucai/pdf-text.ts`, thư viện `unpdf` = PDF.js chạy không cần worker, chỉ tải khi dùng tới; tối đa 30 trang đầu mỗi tệp, 60.000 ký tự) rồi gửi chữ như mô tả: tệp không rời máy người dùng, API giữ nguyên hợp đồng.
  - Chưa đọc được (U-81: có ô mô tả đủ dài thì tự chuyển sang tóm tắt ô mô tả): ảnh JPG / PNG và PDF bản scan (không có lớp chữ) → "Không tìm thấy chữ trong tệp PDF (có thể là bản scan)…"; PDF có mật khẩu; tệp đã lưu của bài đang sửa (chỉ còn `id`, không còn tệp trong trình duyệt). Đọc ảnh cần OCR (tesseract.js) hoặc mô hình đọc được ảnh: để sau.
- U-54: rút gọn **Mô tả cơ bản nội dung proposal** ở form tạo kết nối của SV (`kind: "proposal"`, 2-3 câu, tối đa khoảng 400 ký tự; tóm tắt chính nội dung ô, chưa đọc tệp proposal; `connect-problem-modal.tsx`).
- Giao diện: `src/features/management/components/ucai-summary-field.tsx` (lớp mờ "UCAI đang đọc tệp" / "UCAI đang tóm tắt", xóa nội dung cũ, chữ chạy ra dần). Lần tóm tắt không dùng mô hình (header `local` / `fallback`, 18.2) thì dòng gợi ý dưới ô ghi "Tóm tắt nhanh: câu tiêu biểu nhất của nội dung (chưa dùng mô hình AI), hãy xem lại."
- API: `src/app/api/ai/summarize/route.ts`, giữ trong Next.js.

### 18.2 Hợp đồng API

- **Hợp đồng (giữ nguyên để frontend không phải sửa):** `POST /api/ai/summarize`, JSON `{ "text": "<mô tả đầy đủ hoặc chữ của tệp>", "kind": "problem" | "product" | "proposal" }`. Server nhận tối đa 60.000 ký tự; dài hơn 6.000 ký tự thì **rút gọn bằng trích câu** (giữ các câu tiêu biểu nhất theo thứ tự gốc, `condense`) rồi mới gửi mô hình, thay vì cắt phần đầu (phần đầu tệp PDF thường là trang bìa, mục lục).
  - Thành công: `200`, `text/plain; charset=utf-8`, **stream** từng đoạn chữ (không bọc JSON, không SSE). Header `X-UCAI-Mode`: `ai` (mô hình viết), `local` (chưa cấu hình mô hình → trích câu), `fallback` (mô hình lỗi, quá tải, quá `AI_TIMEOUT_MS` hoặc không trả chữ nào → trích câu).
  - `400` dữ liệu sai hoặc `text` < 20 ký tự; `401` chưa đăng nhập; `403` không phải SV / DN; `429` vượt giới hạn gọi của UCAI (18.4); `500` thiếu `AI_MODEL`. Lỗi của mô hình **không** còn trả `429` / `502` cho người dùng: chuyển sang trích câu và ghi log `[UCAI]` ở server. Lỗi luôn là JSON `{ "error": "<câu tiếng Việt ngắn>" }`, frontend hiện nguyên câu.
- Nội dung: 1 câu tiếng Việt, tối đa khoảng 160 ký tự (`proposal`: 2-3 câu, tối đa khoảng 400 ký tự; bản trích câu lấy 2 câu), không xuống dòng, không dấu ngoặc kép (`SYSTEM_PROMPT` trong `route.ts`). Server bỏ phần `<think>…</think>` của mô hình có "suy nghĩ" (Qwen3, DeepSeek-R1) và dừng khi câu trả lời dài quá gấp đôi độ dài tối đa (320 ký tự; `proposal` 800) (mô hình nhỏ hay viết lan man).

### 18.3 Nguồn tóm tắt và cấu hình (miễn phí hoàn toàn)

Ba tầng; tầng trích câu luôn có, nên UCAI không ngừng hoạt động khi mô hình hết hạn mức hay tắt máy. Lý do chọn: 18.5.

| Tầng | Cấu hình `.env.local` | Ghi chú |
|---|---|---|
| Mô hình mã nguồn mở tự chạy (**khuyên dùng**, cách 1b) | `AI_BASE_URL=http://127.0.0.1:11434/v1/` (Ollama), `AI_MODEL=qwen2.5:7b` (máy yếu: `qwen2.5:3b`, `gemma3:4b`), **để trống** `AI_API_KEY` | Không khóa, không hạn mức, dữ liệu không rời máy chủ. Cài Ollama (https://ollama.com) → `ollama pull qwen2.5:7b`. Đặt biến môi trường `OLLAMA_CONTEXT_LENGTH=8192` cho Ollama để mô hình đọc đủ 6.000 ký tự. Máy chỉ có CPU: tăng `AI_TIMEOUT_MS` (vd `60000`). Dùng được cả llama.cpp (`llama-server`), LM Studio |
| Gói miễn phí của dịch vụ đám mây (cách 1a) | `AI_API_KEY` + `AI_MODEL` (Gemini: `gemini-3.5-flash-lite` hoặc `gemini-3.8-flash`; `gemini-2.5-flash` đã ngừng, tự chuyển sang `gemini-3.5-flash-lite`); `AI_BASE_URL` trống = Gemini (`https://generativelanguage.googleapis.com/v1beta/openai/`), hoặc Groq (`https://api.groq.com/openai/v1/`), OpenRouter (`https://openrouter.ai/api/v1/`, mô hình có đuôi `:free`) | Có hạn mức theo phút / ngày; nội dung gửi đi có thể được nhà cung cấp dùng để cải thiện dịch vụ (18.5) |
| Trích câu (luôn có, không cần cấu hình) | — | `src/lib/ucai/extractive.ts`: tách câu (nối dòng bị ngắt giữa câu của PDF, không tách sau "TP.", "ThS."…), chấm câu theo TF-IDF của âm tiết và cặp âm tiết so với phần còn lại của văn bản, cộng điểm câu đứng đầu và câu nêu nhu cầu ("cần", "mục tiêu", "xây dựng"…), phạt tiêu đề; rút câu tốt nhất về ≤ 160 ký tự (cắt ở dấu phẩy nếu giữ được quá nửa câu) |

- Có `AI_BASE_URL` hoặc `AI_API_KEY` thì bắt buộc `AI_MODEL` (thiếu → `500`, để lỗi cấu hình lộ ra ngay thay vì âm thầm dùng trích câu). `AI_BASE_URL` không kèm khóa thì không gửi header `Authorization`.
- `AI_TIMEOUT_MS` (mặc định `20000`): thời gian tối đa của một lần gọi mô hình, tính cả lúc chữ đang chạy ra. Hết giờ trước khi có chữ đầu tiên → trích câu; hết giờ giữa chừng → dừng ở chữ đã có.
- **Gemini** (`src/lib/ucai/provider.ts`): Gemini 2.5 trở lên "suy nghĩ" trước khi trả lời, phần suy nghĩ có thể dùng hết giới hạn token đầu ra nên câu trả lời rỗng hoặc bị cắt. Gọi Gemini thì gửi thêm `reasoning_effort: "minimal"` (Gemini 3 / 4 không tắt hẳn được suy nghĩ) và `max_tokens: 2048`; câu trả lời vẫn bị chặn ở 320 ký tự. Nhà cung cấp khác giữ `max_tokens: 300`, không gửi `reasoning_effort`.
- **Hết hạn mức / hết token:** Gemini trả `429 RESOURCE_EXHAUSTED` (theo phút, theo ngày, theo token) → server tóm tắt trích câu ngay (`fallback`); khóa sai (`400` / `403`), sai tên mô hình (`404`), lỗi trong luồng trước khi có chữ, bị chặn vì an toàn (không có chữ) cũng vậy. Chữ đã chạy ra một phần mà luồng lỗi thì giữ phần đã có. Mỗi lần gọi sau vẫn thử Gemini trước (lỗi `429` trả về ngay nên không chậm thêm đáng kể).
- Mô hình tự fine-tune (cách 2, 18.6) phục vụ qua Ollama nên chỉ đổi `AI_MODEL`, không sửa code.

### 18.4 Bảo vệ và kiểm thử

- **Bảo vệ (T-06):** có Supabase thì bắt buộc phiên SV / DN (chế độ dữ liệu mẫu không kiểm tra); tối đa 20 lần / 10 phút mỗi người; nhận tối đa 60.000 ký tự, gửi mô hình tối đa 6.000; gọi mô hình tối đa `AI_TIMEOUT_MS`; khóa chỉ nằm ở server. Bộ đếm nằm trong bộ nhớ một tiến trình (D-07).
- **Kiểm thử:** `npm run test:ucai` (`tests/ucai/ucai.test.ts`: trích câu; route với một mô hình giả nói chuẩn OpenAI: không khóa, có khóa, `<think>`, lỗi `429`, quá giờ, không trả chữ, viết lan man, rút gọn đầu vào; rút chữ PDF: nhiều trang / nhiều tệp, PDF không có chữ, tệp hỏng). Không cần mạng, khóa hay Supabase. Phần quyền (TC-AI-02, 03) cần phiên Supabase, thử tay.
- Thử nhanh (chế độ dữ liệu mẫu; có Supabase thì cần cookie phiên SV / DN), xem header `X-UCAI-Mode` bằng `-i`:

```bash
curl -k -N -i -X POST https://localhost:3000/api/ai/summarize -H "Content-Type: application/json" \
  -d '{"text":"Doanh nghiệp cần một hệ thống gợi ý sản phẩm dựa trên lịch sử mua hàng và hành vi xem.","kind":"problem"}'
```

- Tùy chọn sau này: ghi log số lần gọi theo tầng (`ai` / `fallback`) để biết khi nào mô hình hay lỗi. Nếu chuyển sang API riêng của backend: làm endpoint đúng hợp đồng 18.2, đổi đường dẫn trong `streamSummary()` của `ucai-summary-field.tsx` (khác domain thì bật CORS và gửi kèm phiên), rồi xóa `route.ts` và các biến `AI_*` khỏi `.env.example`.

### 18.5 Phân tích khả thi: tóm tắt miễn phí theo hai cách

Viết ngày 10/12/2026. Hạn mức của dịch vụ đám mây đổi thường xuyên và phần lớn không công bố thành bảng cố định: xem lại trang của nhà cung cấp (Google AI Studio, Groq Console, OpenRouter) trước khi dùng. Thời gian chạy trong mục này là ước tính, chưa đo trên máy của nhóm.

**Yêu cầu của UIT Connect.** Đầu vào tiếng Việt: mô tả 200–6.000 ký tự hoặc tài liệu PDF vài trang (đã rút gọn còn ≤ 6.000 ký tự); đầu ra 1 câu ≤ 160 ký tự; lưu lượng nhỏ (mỗi bài 1–3 lần gọi, 50 bài / ngày ≈ 150 lần gọi / ngày); chờ được khoảng 5 giây; chi phí 0 đồng. Đây là việc tóm tắt **rất hẹp** (một câu, một miền nội dung), mô hình đa năng cỡ vừa làm tốt mà không cần huấn luyện thêm.

**Cách 1: dùng mô hình AI miễn phí có sẵn**

*1a. Gói miễn phí của dịch vụ đám mây (Gemini, Groq, OpenRouter)*
- Chất lượng tiếng Việt tốt nhất trong các phương án; không cần phần cứng; code gọi theo chuẩn OpenAI nên chỉ điền 3 biến.
- Hạn mức tham khảo (12/2026, số do cộng đồng ghi lại, không phải bảng chính thức): Gemini Flash khoảng 10 lần / phút, 250 lần / ngày (số ghi cho 2.5 Flash; xem hạn mức thật của mô hình đang dùng trong AI Studio); Groq khoảng 1.000 lần / ngày cho mỗi mô hình; OpenRouter mô hình `:free` 50 lần / ngày khi chưa nạp tiền. Đủ cho demo và đồ án (~150 lần / ngày), nhưng nhà cung cấp có thể giảm hoặc bỏ gói miễn phí bất kỳ lúc nào.
- Rủi ro: nội dung bài đăng (kể cả bài chưa duyệt) gửi ra ngoài; điều khoản gói không trả phí của Gemini API cho phép Google dùng nội dung gửi lên và câu trả lời để cải thiện sản phẩm; phụ thuộc mạng. Rủi ro hết hạn mức đã được tầng trích câu che (`fallback`).
- **Khả thi ngay**, 0 đồng ở quy mô đồ án; không nên là nguồn duy nhất khi chạy thật.

*1b. Mô hình mã nguồn mở tự chạy (Ollama, llama.cpp, LM Studio)*
- Mô hình đa ngôn ngữ có tiếng Việt: Qwen2.5 / Qwen3 (3B, 7B), Gemma 3 (4B, 12B); Llama 3.2 3B yếu tiếng Việt hơn. Bản lượng tử 4 bit: mô hình 3–4B cần khoảng 2,5–3,5 GB RAM / VRAM, 7–8B khoảng 5–6 GB.
- Máy của nhóm (GPU RTX 4060 Laptop 8 GB) chạy được 7–8B trên GPU, mỗi câu tóm tắt vài giây. Máy chỉ có CPU chạy được 3B nhưng đọc tài liệu 6.000 ký tự có thể mất hàng chục giây (tăng `AI_TIMEOUT_MS`).
- 0 đồng thật, không hạn mức, không cần khóa, dữ liệu không rời máy chủ. Bản 7B đủ tốt cho câu tóm tắt một câu; bản 3B đôi khi lan man (server chặn ở 320 ký tự, người dùng sửa lại được).
- Hạn chế: cần một máy chạy liên tục. Dịch vụ host miễn phí phổ biến cho web (Vercel, Render) không có GPU hay RAM đủ cho mô hình. Phương án 0 đồng khi chạy công khai: máy của nhóm / phòng lab, Oracle Cloud Always Free (CPU ARM, tới 24 GB RAM, cần thẻ để đăng ký), Hugging Face Spaces bản CPU miễn phí (2 vCPU, 16 GB RAM, tự ngủ khi lâu không dùng); chạy CPU thì chỉ nên dùng mô hình 1,5–3B.
- **Khả thi**: demo được ngay trên máy nhóm; chạy công khai cần một máy chủ ≥ 8 GB RAM bật liên tục.

**Cách 2: tự xây dựng mô hình nhỏ chuyên tóm tắt (fine-tune)**

- Mô hình nền: ViT5-base (VietAI, khoảng 310 triệu tham số, kiểu encoder–decoder; bản tóm tắt báo `VietAI/vit5-base-vietnews-summarization` đạt ROUGE-1 khoảng 62,8 trên VietNews theo bài báo ViT5), BARTpho (VinAI); hoặc Qwen2.5-0.5B / 1.5B-Instruct huấn luyện thêm bằng LoRA.
- **Dữ liệu là phần khó nhất.** Cần khoảng 1.000–5.000 cặp (mô tả / tài liệu → câu tóm tắt ≤ 160 ký tự đúng giọng UIT Connect). Repo chỉ có vài chục mô tả viết tay (`src/api/mock/seed.ts`); bộ `large` sinh theo khuôn, lặp mẫu, không dùng để huấn luyện được. Nguồn có thể: tự viết tay (khoảng 2–3 phút một cặp, 1.000 cặp ≈ 35–50 giờ công); bộ công khai VietNews, WikiLingua (khác miền, tóm tắt 2–3 câu); sinh nhãn bằng mô hình lớn rồi người duyệt (chưng cất). Điều khoản Gemini API cấm dùng dịch vụ để phát triển mô hình cạnh tranh, nên nếu chưng cất thì sinh nhãn bằng mô hình mở giấy phép Apache-2.0 (Qwen2.5) chạy ở cách 1b.
- Huấn luyện miễn phí được: Google Colab (GPU T4 16 GB, phiên bị giới hạn, không đảm bảo có GPU), Kaggle Notebooks (khoảng 30 giờ GPU / tuần), hoặc RTX 4060 8 GB của nhóm (LoRA cho mô hình 0,5–1,5B; ViT5-base với batch nhỏ). Vài nghìn cặp: ước tính vài chục phút tới 1–2 giờ.
- Phục vụ: Qwen + LoRA → gộp trọng số → GGUF → Ollama, **dùng lại nguyên kênh 1b** (chỉ đổi `AI_MODEL`). ViT5 / BARTpho không chạy trên Ollama: cần một dịch vụ Python riêng (FastAPI + transformers, hoặc ONNX / CTranslate2 trên CPU) trả đúng hợp đồng 18.2, tức thêm một dịch vụ phải vận hành.
- Đánh giá: tập kiểm tra 100–200 cặp, ROUGE-L / BERTScore và chấm tay; phải thắng cả tầng trích câu lẫn `qwen2.5:7b` mới đáng dùng (với tóm tắt tin tức, cách trích câu đơn giản như lấy 3 câu đầu vốn là mốc khó vượt).
- Rủi ro: ít dữ liệu thì mô hình học thuộc, bịa số liệu; ViT5 chỉ nhận đầu vào khoảng 1.024 token nên tài liệu dài vẫn cần bước rút gọn `condense`; đổi yêu cầu (vd tóm tắt 2 câu, thêm tiếng Anh) là phải gán nhãn và huấn luyện lại.
- **Khả thi về kỹ thuật, chưa hiệu quả ở giai đoạn này**: tiền 0 đồng nhưng công sức lớn nhất (dữ liệu), chất lượng chưa chắc hơn 1b.

**So sánh**

| Tiêu chí | 1a. Gói miễn phí đám mây | 1b. Mô hình mở tự chạy | 2. Tự fine-tune mô hình nhỏ |
|---|---|---|---|
| Tiền | 0 đồng trong hạn mức | 0 đồng (máy sẵn có) | 0 đồng (Colab / Kaggle / máy nhóm) |
| Công sức | Điền 3 biến | Cài Ollama, tải mô hình, điền 2 biến | Gán nhãn 1.000+ cặp, huấn luyện, đánh giá, đóng gói, vận hành |
| Chất lượng tiếng Việt | Cao | Khá (7B) / trung bình (3B) | Phụ thuộc dữ liệu; giữ đúng khuôn 1 câu nếu đủ dữ liệu |
| Độ trễ (ước tính) | 1–3 giây + mạng | GPU vài giây; CPU hàng chục giây | ViT5 trên CPU 1–2 giây |
| Hạn mức, phụ thuộc | Có, đổi bất kỳ lúc | Không; máy phải bật | Không; máy phải bật |
| Riêng tư | Dữ liệu ra ngoài | Không rời máy chủ | Không rời máy chủ |
| Tích hợp vào code | Đã có | Đã có (không cần khóa) | Qwen + LoRA qua Ollama: đã có; ViT5: thêm dịch vụ |
| Kết luận | Khả thi ngay, dùng cho demo | Khả thi, nguồn chính | Để sau, khi có dữ liệu thật |

**Kết luận.** Triển khai theo tầng (18.3): mô hình mở tự chạy làm nguồn chính (máy nhóm khi demo, máy chủ ≥ 8 GB RAM khi chạy thật), gói miễn phí đám mây dùng khi không có máy, trích câu luôn sẵn sàng làm dự phòng. Tổng chi phí 0 đồng và UCAI vẫn trả kết quả khi mô hình lỗi. Cách 2 làm khi web đã chạy một thời gian: mỗi bài được duyệt là một cặp (mô tả, mô tả tóm tắt mà người đăng đã xem và sửa lại), tức nhãn thật và miễn phí; có khoảng 1.000 cặp thì fine-tune theo 18.6 và so với cách 1b.

### 18.6 Quy trình fine-tune (khi làm cách 2)

1. **Dữ liệu:** chỉ lấy bài đã công khai: `select post_type, description, summary from "Post" where review_status = 'approved' and deleted_at is null` (Supabase thật, không lấy bộ mock). Bỏ cặp có tóm tắt > 160 ký tự hoặc trùng nguyên một câu của mô tả (người đăng giữ nguyên bản trích câu, không phải nhãn tốt). Chia 80 / 10 / 10 theo bài.
2. **Huấn luyện:** Qwen2.5-0.5B hoặc 1.5B-Instruct + LoRA (PEFT hoặc Unsloth) trên Kaggle / Colab / RTX 4060; mỗi mẫu là một hội thoại giống lúc chạy thật (system = `SYSTEM_PROMPT[kind]` của `route.ts`, user = mô tả, assistant = tóm tắt); 2–3 epoch.
3. **Đánh giá** trên tập kiểm tra: ROUGE-L, BERTScore, chấm tay 50 câu; so với `summarizeExtractive` và `qwen2.5:7b`. Thua thì dừng ở cách 1b.
4. **Đóng gói:** gộp LoRA vào trọng số → GGUF (`convert_hf_to_gguf.py` của llama.cpp, lượng tử `q4_k_m`) → `Modelfile` (`FROM ./ucai-tom-tat.gguf`) → `ollama create ucai-tom-tat -f Modelfile` → `.env.local`: `AI_MODEL=ucai-tom-tat`. Không sửa code.
