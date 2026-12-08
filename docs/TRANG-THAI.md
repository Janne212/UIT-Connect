# Trạng thái — UIT Connect

> Phần E của bộ tài liệu (mục 20–23): đã sửa, chưa sửa và tồn đọng, lý do các quyết định, lịch sử giai đoạn 1.
> Mã: `C` quyết định đã chốt · `B` lỗi trong code PR #3 · `L` lệch frontend ↔ backend · `T` chức năng FLOW mà backend thiếu · `S` lỗi tìm thấy khi chạy Supabase local · `U` góp ý giao diện · `Q` quy trình · `D` tồn đọng tìm thấy khi gộp tài liệu (08/12/2026). Chú thích trong code và migration ghi `FLAW <mã>` theo tên tài liệu cũ `FLAW.md` (đã gộp vào file này rồi xóa).
> Số mục đánh liên tục trong bộ tài liệu: 1–11 `CLAUDE.md` (chi tiết mục 4–6 ở `docs/MOI-TRUONG.md`), 12–18 `docs/NGHIEP-VU.md`, 19 `docs/LUONG-CHUC-NANG.md`. Sửa xong một mã hay tìm thấy lỗi mới thì cập nhật mục 20, 21 trong cùng PR.

## 20. Đã sửa

Nhánh `feature/backend-giai-doan-2`, 07–08/12/2026, so với PR #3 (backend giai đoạn 1).

**Quyết định đã chốt (C)**

| Mã | Vấn đề | Đã làm | Vị trí chính |
|---|---|---|---|
| C-01 | Mật khẩu tối thiểu 8 ký tự | Zod `PASSWORD_MIN = 8`; `minimum_password_length = 8` | `src/lib/validation/schemas.ts`, `supabase/config.toml` |
| C-02 | Đăng ký nhận mọi email | Bỏ điều kiện `@gm.uit.edu.vn` ở form | `register-form.tsx` |
| C-03 | Đăng ký xong không giữ đăng nhập, về landing page. **Đã thay bằng C-04** | (cũ) `registerAction` đăng xuất nếu Supabase trả phiên; về `/?registered=1\|confirm` | `src/server/bridge/actions.ts`, `live-notifications.tsx` |
| C-04 | Đăng ký xong tự đăng nhập, không bắt người dùng đăng nhập thủ công (yêu cầu 08/12/2026, thay C-03) | `registerAction` giữ phiên Supabase vừa tạo và trả `session`; form gọi `signIn` vào `/settings/student` / `/settings/company` kèm lời chào như chế độ dữ liệu mẫu. Project bật xác nhận email thì Supabase không trả phiên: vẫn về `/?registered=confirm` | `src/server/bridge/actions.ts`, `register-form.tsx`, `src/api/auth.ts` |

**Lỗi trong code PR #3 (B)**

| Mã | Vấn đề | Đã làm | Vị trí chính |
|---|---|---|---|
| B-01 | Hai hệ thống đăng nhập | Chỉ dùng phiên Supabase; vai trò vào JWT qua hook (claim `user_role`); `proxy.ts` đọc claim; layout lấy phiên từ server; cookie giả chỉ còn ở chế độ dữ liệu mẫu | `src/proxy.ts`, `src/lib/supabase/proxy.ts`, `src/lib/auth/session.ts`, migration 03, `config.toml` |
| B-02 | Đường dẫn thông báo sai route | `link_path` theo route frontend; ô vuông theo loại | migration 02, `src/lib/mappers/connections.ts` |
| B-03 | Khách không đọc được tên nhóm / hồ sơ | Khách đọc hồ sơ, nhóm, thành viên đang hoạt động theo cột; không ghi được gì | migration 03 |
| B-04 | `Attachment.is_public` không có tác dụng | Khách thấy tên tệp, tải qua `attachment_link`; route chuyển khách về đăng nhập khi cần | migration 03, `src/app/attachments/[id]/route.ts` |
| B-05 | Quyền chấp nhận / hủy kết nối nhóm | Chỉ trưởng nhóm hiện tại (hoặc chính SV của kết nối cá nhân) | migration 05 |
| B-06 | URL Supabase local không khớp | `site_url` / redirect `https://localhost:3000`; `npm run dev` chạy HTTPS | `config.toml`, `package.json`, `.gitignore`, `.env.example` |
| B-07 | Thiếu `seed.sql` | `01_demo.sql` sinh từ mock frontend + bộ small / large | `scripts/generate-seed.ts`, `supabase/seed/` |
| B-08 | Giới hạn 2 đề xuất | Bỏ giới hạn; quét spam mỗi 5 phút, GV / admin xử lý trên trang Duyệt bài | migration 06, `src/api/moderation.ts`, `spam-reports.tsx` |
| B-09 | "Hôm nay" lệch múi giờ | `app.today_vn()`; frontend theo `Asia/Ho_Chi_Minh` | migration 04, `src/lib/time.ts`, `format.ts`, `utils.ts` |
| B-10 | Bài xóa khi chờ duyệt vẫn "quá hạn duyệt" | Xóa hẳn (`delete_pending_post`, xóa cả tệp), lịch sử ở `PostDeletionLog`, khối "Bài đã xóa" | migration 04, `src/lib/services/posts.ts`, `posts-manager.tsx` |
| B-11 | DN ẩn / xóa bài toán thì kết nối biến mất | Kết nối nối LEFT với bài toán; các bên vẫn đọc bài; yêu cầu chờ của bài đã xóa không chấp nhận được | migration 03, 05 |
| B-12 | Policy đọc `BusinessProblem` / `PortfolioItem` luôn đúng | Ghi đủ tên bảng trong điều kiện; có test khách không đọc được bài chưa duyệt | migration 03, `20_tests.sql` |

**Lệch frontend ↔ backend đã quyết (L)**

| Mã | Quyết định | Đã làm |
|---|---|---|
| L-01 | Trạng thái `pending` | Đổi tên `pending_review` → `pending`; frontend hiện `expired` là "Bị từ chối" (lý do "Quá hạn duyệt"), "Đã ẩn" đọc từ `hidden_at` |
| L-02 | Sửa bài đã duyệt → lượt duyệt mới | `update_post` mở lượt mới, bài tạm rời danh sách công khai; sửa bài bị từ chối kèm `resubmit` = gửi duyệt lại trong cùng giao dịch |
| L-03 | Chỉ trưởng nhóm gửi kết nối thay nhóm | Trigger kiểm tra; rút: người gửi hoặc trưởng nhóm hiện tại |
| L-04 | 3 giai đoạn kết nối | Mục 13.3; kết nối theo sản phẩm không ghi giải ngân |
| L-05 | Bắt buộc chấm sao khi hoàn thành | `complete_connection` ghi trạng thái + đánh giá trong một giao dịch |
| L-06 | Sửa nội dung yêu cầu | `update_connection_request` (bên gửi, khi còn chờ) |
| L-07 | Rút yêu cầu hiện "Đã rút" | Giữ dòng `withdrawn`; danh sách trả cả yêu cầu đã rút |
| L-10 | Hình thức hợp tác là danh sách chọn | `COLLABORATION_OPTIONS` = 4 nhãn của enum; lớp nối đổi nhãn ↔ enum; sửa ánh xạ "không kinh phí" trong `generate-seed.ts` |
| L-15 | DN kết nối thẳng tới sản phẩm | `problem_id` rỗng, `item_id` có, cột `company_id` bắt buộc |
| L-16 | Hủy kết nối bắt buộc biên bản | Database kiểm tra `termination_agreement`; popup tải biên bản lên trước khi hủy |
| L-18 | Tác giả sản phẩm = cả nhóm | Không ghi `ItemMember` nữa |
| L-20 | Bỏ giới hạn 2 đề xuất | Theo B-08 |
| L-21 | Thông báo mới hiện ngay | Realtime trên `Notification` → thông báo nổi + số chưa đọc |
| L-23 | Lỗi đăng nhập một câu chung | Cả hai chế độ |
| L-24 | Link khôi phục mật khẩu 15 phút | `otp_expiry = 900` (project thật: đặt ở Dashboard) |
| L-25 | Trưởng nhóm đăng và quản lý sản phẩm của nhóm | Policy + RPC theo trưởng nhóm; trang Quản lý bài đăng của SV hiện bài của các nhóm mình làm trưởng nhóm + sản phẩm cá nhân |
| L-26 | GVHD cho cả Project, Product, Paper | Bỏ `ck_item_advisor` và điều kiện Zod |
| L-27 | Thời hạn bài toán | Hợp lệ từ hôm nay (giờ VN) |
| L-29 | Mọi thành viên nhóm nhận thông báo kết nối | Thông báo gửi cả nhóm |
| L-30 | Tìm SV theo tên, email, MSSV | `search_students` (SECURITY DEFINER, chỉ SV gọi): tên không dấu, đúng MSSV, đúng email đăng nhập; không trả email |
| L-31 | Ẩn lời mời đã từ chối | Danh sách chỉ còn lời mời đang chờ, chưa hết hạn |

**Chức năng FLOW backend còn thiếu (T)**

| Mã | Đã làm |
|---|---|
| T-01 | `review_post`: duyệt, từ chối, gỡ duyệt, duyệt lại; giữ lịch sử các lượt |
| T-02 | Lần gửi > 1 báo mọi GV đang hoạt động |
| T-03 | Thống kê trang Duyệt bài đếm ở server (`reviewStats`); tải mọi bài chờ duyệt + 300 bài đã chốt gần nhất |
| T-04 | `save_student_profile` lưu hồ sơ + kỹ năng + kinh nghiệm + thành tích; xem hồ sơ SV khác |
| T-06 | Bảo vệ route UCAI (mục 18) |
| T-07 | Người cuối cùng (kể cả trưởng nhóm còn một mình) rời nhóm → nhóm giải tán |
| T-08 | Liên kết mời `/groups/join?code=…`; trang tham gia nhóm bằng mã |

**Lỗi tìm khi chạy Supabase local thật (S, 07–08/12/2026)**

| Mã | Vấn đề | Đã làm | Vị trí chính |
|---|---|---|---|
| S-01 | Bật hook thì mọi lần đăng nhập lỗi 500 (`permission denied for schema extensions`): `Profile` có index `app.f_unaccent(full_name)`, khi lập kế hoạch PostgreSQL inline hàm và cần USAGE trên `extensions`, quyền `supabase_auth_admin` không có. Test SQL không bắt được vì biểu thức index đã được lưu sẵn bằng superuser | Cấp `usage on schema extensions` cho `supabase_auth_admin`; stub test cấp quyền giống Supabase; `run.sh` gọi hook trong phiên mới của `supabase_auth_admin` | migration 03, `00_supabase_stub.sql`, `run.sh` |
| S-02 | Tham số `next` lọt `/\evil.com`, `/%09/evil.com` (open redirect) | `safeInternalPath` dùng chung | `src/lib/utils.ts`, `use-session.tsx`, `auth/confirm/route.ts`, `src/server/actions/auth.ts` |
| S-03 | Link xác nhận mẫu mặc định (`?code=`) bị coi là link hỏng | `/auth/confirm` nhận cả `token_hash` lẫn `code` | `src/app/auth/confirm/route.ts` |
| S-04 | Tải tệp lỗi sau khi tạo bài → gửi lại sinh bài trùng | Tạo bài + đính kèm là một thao tác; tệp lỗi thì gỡ bài vừa tạo; sửa bài thì báo nội dung đã lưu | `src/api/backend/upload.ts`, `src/api/problems.ts`, `products.ts` |
| S-05 | Tài liệu mâu thuẫn với luật hiện hành | Viết lại; nay gộp vào `CLAUDE.md` và `docs/` (D-11) | |
| S-06 | Bộ mock large: đã đăng nhập thì danh sách Sản phẩm sinh viên và khối sản phẩm ở trang chủ trống ("Có lỗi xảy ra" sau 8 giây). Policy ghi `FOR ALL` của bảng con cũng là policy đọc, nên mỗi dòng `PostTag` nhúng trong danh sách gọi `app.owns_post()` (khoảng 154.000 lần, 33,7 giây > `statement_timeout` 8 giây của `authenticated`); danh sách lọc 3 loại bài không dùng được thứ tự của `ix_post_catalog` nên dựng phần nhúng cho mọi bài rồi mới sắp xếp (khách 2,5 giây) | Tách `ptags_write`, `pci_write`, `im_write`, `ctag_write` thành INSERT / UPDATE / DELETE (quyền không đổi, đọc chỉ qua `*_read`); thêm index `ix_post_catalog_time`, `ix_post_catalog_views`. Một trang còn khoảng 0,1 giây cho mọi vai trò và mọi kiểu sắp xếp | migration `20261208000004`, `20_tests.sql` mục 21 |
| S-07 | Trưởng nhóm vừa tạo nhóm, mời SV A, rồi bấm **Thu hồi** và **Mời** người khác: lần lượt hiện "Chỉ trưởng nhóm được mời thành viên", "Sinh viên không còn trong nhóm" (màn hình lỗi của Next.js); F5 thì Nhóm của tôi và Hồ sơ không còn nhóm nào. Nguyên nhân (08/12/2026, theo nhật ký đăng nhập của Supabase Auth và log PostgreSQL): giữa lúc mời và lúc bấm, một tài khoản SV khác **trùng họ tên hiển thị** đăng nhập ở tab khác của cùng trình duyệt. Mọi tab dùng chung cookie phiên, nên tab cũ vẫn hiện giao diện trưởng nhóm nhưng server chạy dưới tài khoản mới: RLS ẩn lời mời của nhóm, trigger chặn mời; F5 hiện nhóm của tài khoản mới (chưa có nhóm). Dữ liệu nhóm không mất; chính trưởng nhóm bấm cùng lúc thì không lỗi | Tab nhớ phiên lúc tải trang, đối chiếu với phiên hiện tại khi tab khác vừa tải trang (BroadcastChannel), khi quay lại tab, sau mỗi lần tải dữ liệu của tôi và khi thao tác ghi bị từ chối (đổi câu lỗi thành "Phiên đăng nhập đã thay đổi…"); khác thì hiện hộp thoại không đóng được, chỉ có **Tải lại trang**. Nút Mời / Thu hồi / Thêm / Rời nhóm / Đồng ý / Từ chối khóa khi đang gửi và báo lỗi bằng thông báo nổi (trước đó lỗi văng ra màn hình, bấm hai lần gửi hai yêu cầu, rời nhóm lỗi lần đầu không báo) | `src/lib/session-sync.ts`, `session-watcher.tsx`, `src/api/backend/client.ts`, `reads.session`, `group-detail-modal.tsx`, `groups-view.tsx`, `flows.test.ts` |
| S-08 | Bộ mock large: trang **Duyệt bài đăng** của GV không hiện bài nào ("Không có bài đăng nào") dù ô thống kê đếm 808 bài chờ duyệt. Danh sách đọc kèm 300 bài đã chốt gần nhất sắp theo `updated_at`, cột này không có index nên Postgres dựng phần nhúng cho cả 54.560 bài rồi mới sắp xếp; policy `review_read` gọi `app.owns_post()` trước `app.is_staff()` cho từng dòng `PostReview` nhúng. Tổng 12 giây > `statement_timeout` 8 giây → "Có lỗi xảy ra", mà màn hình bỏ qua lỗi nên hiện như danh sách rỗng. Tìm từ khóa phổ biến cũng vậy ("nhom" 11,6 giây) | Index `ix_post_recent_update (updated_at desc) where deleted_at is null`; `review_read` = `(select app.is_staff()) or app.owns_post(post_id)` (quyền không đổi). Còn 14 ms (bài đã chốt), 54 ms (bài chờ), tìm "nhom" 14 ms. Màn hình báo lỗi kèm **Thử lại**; Duyệt / Từ chối khóa khi đang gửi, chỉ báo thành công khi server nhận (D-15 của màn hình này) | migration `20261208000005`, `review-view.tsx`, `20_tests.sql` mục 22, `flows.test.ts` |

Đã thử trên Supabase local sau khi sửa: đăng nhập 4 vai trò (claim `user_role` đúng); Storage và route tải tệp (khách / người đăng nhập / người ngoài đúng quyền); Realtime (chỉ người nhận thấy thông báo); ứng dụng Next (proxy chặn route, `/api/bridge` đọc đúng quyền, Server Action ghi được và chặn CSRF); đăng ký qua Supabase Auth (đăng ký, đăng nhập lại, báo lỗi mật khẩu ngắn / email trùng).

**Góp ý giao diện (U, 08/12/2026)**

| Mã | Góp ý | Đã làm | Vị trí chính |
|---|---|---|---|
| U-01 | Bấm thông báo kết nối → trang Tiến trình kết nối, mở luôn popup | `/connections?open=<id>&tab=…`; trang đợi danh sách tải xong rồi mở popup đúng tab, chạy lại khi tham số đổi, rồi bỏ tham số khỏi địa chỉ; không còn quyền xem thì báo lỗi. Nút "Đã gửi kết nối · Xem tiến trình" cũng mở thẳng popup | `connections-view.tsx`, `connection-detail-modal.tsx` (`initialTab`), `src/api/connections.ts`, migration `20261207000002` |
| U-02 | Thông báo duyệt / từ chối → trang thông tin bài | Mọi kết quả duyệt dẫn tới `/problems/<id>` hoặc `/products/<id>`; chủ bài xem được cả bài bị từ chối, kèm dải trạng thái và lý do; thông báo cũ được tính lại đường dẫn | migration `20261208000001`, `src/api/posts.ts` |
| U-03 | Mục Nhóm thực hiện có "Cá nhân", mặc định "Cá nhân" | Sản phẩm cá nhân (`team_id` null); kết nối DN → SV; thẻ / chi tiết / hàng đợi duyệt hiện tên SV; hồ sơ SV liệt kê sản phẩm cá nhân; trang Hướng dẫn đổi bước | migration `20261208000002`, `product-form.tsx`, `src/lib/queries/frontend.ts`, `src/server/bridge/reads.ts`, `src/lib/mappers/posts.ts`, `src/constants/legal.ts` |
| U-04 | Bấm bất kỳ đâu trên thẻ để mở chi tiết | Tiêu đề thẻ là link, lớp phủ của link phủ kín thẻ; nút "Xem chi tiết" nằm trên lớp phủ | `content-card-shell.tsx` |
| U-05 | Xem được bài toán / sản phẩm đã hết hạn | Thẻ hết hạn (vẫn làm mờ, nhãn "Đã hết hạn") bấm được và có "Xem chi tiết"; chi tiết không cho gửi kết nối tới bài hết hạn | `challenge.tsx`, `problem-detail-view.tsx` |
| U-06 | Bỏ "Lưu nháp", tự động lưu nháp; nút đổi thành "Hủy" | Cả hai form (mục 19.9, 19.10) | `form-shared.tsx` (`useDraftAutosave`), `problem-form.tsx`, `product-form.tsx` |
| U-07 | Tìm được cả tên DN, tên nhóm, tên SV | Trước chỉ khớp tiêu đề + tóm tắt. Cột `Post.search_owner` gộp vào `search_tsv` (mục 16) | migration `20261208000003`, `02_bulk_lib.sql`, `generate-seed.ts`, `src/api/products.ts` |

**Tồn đọng đã xử lý (D)**

| Mã | Vấn đề | Đã làm |
|---|---|---|
| D-11 | 18 file code / cấu hình trỏ tới tài liệu cũ (`docs/BACKENDRULES.md`, `FLAW.md`, `MOCK-INSTRUCTION.md`…) | 08/12/2026: gộp 8 tài liệu cũ vào `CLAUDE.md` và 4 file `docs/` rồi xóa; chú thích ở README, `.env.example`, `scripts/`, `supabase/config.toml`, `supabase/seed/`, `supabase/tests/`, `tests/backend/`, `src/` trỏ sang mục mới. Chú thích `FLAW <mã>` trong code và migration giữ nguyên (tra mã ở file này) |

## 21. Chưa sửa và tồn đọng

**Tạm hoãn / còn làm dở (từ FLAW)**

| Mã | Nội dung | Hiện trạng / việc còn lại |
|---|---|---|
| L-08 | Đăng ký DN: họ tên người đại diện | Tạm hoãn. Lớp nối dùng tên DN làm `full_name` |
| L-09 | Đăng ký SV: khoa và chuyên ngành riêng | Tạm hoãn. Lớp nối tra mã khoa theo tên khoa của form |
| L-10 (câu chữ) | Nhãn 4 hình thức hợp tác | `COLLABORATION_TYPE_LABEL` (`src/lib/constants.ts`) còn đánh dấu `[XÁC NHẬN]`: nhóm duyệt lại câu chữ |
| L-11 | Hạn mức tệp theo `SystemSetting` | Backend đã kiểm tra (bài 10 MB, kết nối 20 MB, 7 loại). Ô chọn tệp frontend vẫn cố định JPG, PNG, PDF ≤ 10 MB (`file-dropzone.tsx`); lớp nối đã có `reads.attachmentLimits` để nối |
| L-12 | Trang đặt lại mật khẩu `/reset-password` | Email khôi phục gửi được nhưng chưa có trang nhập mật khẩu mới (cần kiểm tra ≥ 8 ký tự; hàm `updatePassword` chỉ còn ở lớp cũ) |
| L-13 | Vai trò `admin` ở frontend | Admin dùng giao diện và route của GV |
| L-14 | Đăng nhập Google / Apple | Giai đoạn 2 |
| L-17 | "Ghi nhớ đăng nhập 30 ngày" | Chế độ Supabase ô chọn không có tác dụng (phiên tự làm mới) |
| L-19 | Gắn sản phẩm có sẵn vào nhóm | Chế độ Supabase báo "Sản phẩm đã thuộc nhóm đăng bài" |
| L-22 | MSSV của SV đăng ký bằng email ngoài trường | `student_code` để trống, chỉ admin sửa được |
| L-28 | Trường bắt buộc / định dạng ở form đăng bài | Frontend bắt buộc Lĩnh vực, Công nghệ / Kỹ năng (≥ 1), Kết quả nổi bật, Quyền lợi, Kết quả mong đợi; backend không bắt buộc các trường này. Kết quả nổi bật là chữ tự do; lớp nối giữ các dòng số liệu đã có khi sửa bài |
| T-05 | Tải ảnh đại diện / logo ≤ 1 MB | Backend có bucket `avatars`; frontend chưa có nút tải ảnh |
| B-04 (giao diện) | Biểu tượng khóa cho tệp không công khai khi khách xem | Trang chi tiết bài chưa có khối danh sách tệp đính kèm. Dữ liệu đã có (`Attachment.id`, `isPublic`, link `/attachments/<id>`); khi thêm khối thì hiện khóa + "Đăng nhập để xem" cho `isPublic = false`; form tải tệp thêm ô **Cho khách xem và tải** |
| B-11 (giao diện) | Nhãn "Bài toán đã bị xóa / đã ẩn" trong chi tiết kết nối | Kết nối vẫn hiện đủ; chưa có nhãn riêng |
| L-21 (giao diện) | Mở thông báo nhảy thẳng tới đúng chỗ | Đã làm cho thông báo kết nối (U-01) và kết quả duyệt (U-02). Trang Duyệt bài chưa đọc `?highlight=` (thông báo gửi duyệt cho GV); trang Nhóm chưa đọc `?open=` (thông báo nhóm) |
| Q-01 | PR #4 nhắm thẳng `main` (cùng nhánh với PR #3, mô tả không khớp) | Việc của trưởng nhóm trên GitHub: đóng PR #4; `main` chỉ nhận từ `develop` |
| Q-02 | PR #3 merge khi chưa review | Nhóm backend chạy lại `npm install`, `typecheck`, `build`, `test:db`, `test:backend` trên `develop` |

**Tồn đọng tìm thấy khi gộp tài liệu (D, 08/12/2026)**

| Mã | Nội dung | Việc nên làm |
|---|---|---|
| D-01 | `src/server/actions/*` (Server Action dùng FormData của giai đoạn 1) không còn nơi nào import. `auth.ts` trong đó vẫn chuyển `/login?registered=…` (trái C-04); `updatePassword`, `recordDisbursementAction` chỉ có ở đây | Nhóm quyết định xóa hay giữ làm tham chiếu; không thêm code mới vào đây |
| D-02 | Nhiều màn hình bỏ qua `error` của `useApi`: lỗi đọc (mất mạng, hết phiên, lỗi quyền) hiện như danh sách rỗng / "Không tìm thấy". Gồm `connections-view`, `groups-view`, `group-profile-view`, `latest-posts`, `posts-manager`, `problem-detail-view`, `problem-list-view`, `product-list-view`, `notifications-view`, `company-profile-view`, `student-profile-view` | Hiện câu lỗi + nút thử lại |
| D-03 | Ô tìm kiếm chỉ khớp nguyên từ (`plainto_tsquery`): gõ dở "Nguy" không ra "Nguyễn" | Nếu cần: tìm theo tiền tố cho từ cuối (`to_tsquery` với `:*`) |
| D-04 | Form bài toán báo "Thời hạn phải sau hôm nay." trong khi luật là "từ hôm nay trở đi" (form đã cho chọn hôm nay, chỉ sai câu chữ) | Sửa câu trong `problem-form.tsx` |
| D-05 | Giải ngân theo mốc (`disbursement_amount_vnd`): database + service có, lớp nối và giao diện chưa có | Chờ thiết kế giao diện |
| D-06 | Hàng đợi email của `Notification` (`email_status`) chưa có bộ gửi | Giai đoạn 2 |
| D-07 | Bộ đếm giới hạn UCAI nằm trong bộ nhớ một tiến trình | Chạy nhiều máy chủ / serverless thì chuyển sang database hoặc Redis |
| D-08 | Dọn lớp dữ liệu mẫu: `HUONG-DAN-GITHUB.md` mục 7 và FLAW B-07 định bỏ `src/api/mock` (phần chạy trong trình duyệt) + thanh đổi vai trò sau khi nối xong; hiện vẫn giữ hai chế độ | Nhóm chốt thời điểm; trước đó mọi thay đổi vẫn giữ hai chế độ |
| D-09 | Bảng `ItemMember` không còn được ghi (L-18) | Khi chắc không cần: migration xóa bảng, policy `im_read`, trigger `tg_itemmember_check` |
| D-10 | `src/lib/supabase/admin.ts` chưa nơi nào dùng | Giữ cho giai đoạn 2 (job có `CRON_SECRET`, thao tác admin) |
| D-12 | Mất kết nối Realtime thì số thông báo chưa đọc không tự đồng bộ lại (kế hoạch L-21: đếm lại khi người dùng quay lại tab) | Gọi `countUnreadNotifications` khi tab được mở lại |
| D-13 | Trang chi tiết sản phẩm (chế độ Supabase): các thẻ "Các sản phẩm tương tự" hiện "Nhóm sinh viên" thay vì tên nhóm (sản phẩm cá nhân hiện "Sinh viên" thay vì tên SV). `reads.listSimilarProducts` chỉ trả danh sách sản phẩm, `src/api/products.ts` không nạp nhóm / sinh viên vào bộ nhớ đệm, nên `getGroupSync` / `getStudentSync` trong `product-card-item.tsx` không tìm thấy và dùng chữ dự phòng (tìm thấy khi kiểm tra S-06, 08/12/2026) | `listSimilarProducts` ở lớp nối trả kèm `groups`, `students` như `searchProducts`, rồi `remember()` ở `src/api/products.ts`; kiểm tra tương tự cho `listSimilarProblems` (tên DN) |
| D-14 | `searchProblems` / `searchProducts` đọc trang vượt quá số trang (vd. trang 2 khi chỉ có 3 bài) thì PostgREST trả lỗi `PGRST103` (416) thay vì trang rỗng, giao diện hiện lỗi. `test:backend` với `SEED=none` hỏng kịch bản phân trang vì vậy (có bộ mock thì qua) (tìm thấy khi kiểm tra S-07) | Bắt `PGRST103` ở `src/lib/queries/frontend.ts` (trả trang rỗng kèm tổng số), hoặc giao diện kẹp số trang |
| D-15 | `useAction` không ném lỗi (`run` trả `undefined`) nhưng nhiều nơi gọi xong vẫn báo thành công: `connection-detail-modal.tsx` (Chấp nhận, Từ chối, Rút yêu cầu, Phê duyệt proposal, Hoàn thành, Sửa yêu cầu). Đọc `x.error` ngay sau `await x.run()` là giá trị của lần vẽ trước nên lần lỗi đầu không được báo: `product-detail-view.tsx` (gửi kết nối), `connection-detail-modal.tsx` (Hủy kết nối). Nút "Đánh dấu đã đọc tất cả" (`notifications-view.tsx`) không bắt lỗi. Nhóm đã sửa ở S-07, trang Duyệt bài ở S-08 | Chỉ báo thành công khi `run` trả kết quả; báo lỗi từ giá trị trả về / `catch`, không đọc `x.error` ngay sau `await` |

## 22. Lý do các quyết định

Tóm tắt phần phân tích gốc trong `FLAW.md` (tài liệu cũ, 07/12/2026, trước khi sửa) để biết vì sao luật hiện hành như vậy.

- **C-03:** quyết định "đăng xuất thì về landing page" được hiểu là dành cho **luồng sau khi đăng ký** (đăng xuất thường vốn đã về `/`). Cách hiểu này khác acceptance criteria cũ ("đăng ký xong chuyển sang Đăng nhập") và FLOW cũ (tự đăng nhập rồi vào `/settings`).
- **C-04 (thay C-03, 08/12/2026):** người giao việc yêu cầu đăng ký xong tự đăng nhập, không để người dùng đăng nhập thủ công; quay về FLOW cũ (vào `/settings` để hoàn thiện hồ sơ), cũng là hành vi sẵn có của chế độ dữ liệu mẫu. Khi project bật xác nhận email, Supabase chỉ cấp phiên sau khi người dùng mở link xác nhận, nên trường hợp đó vẫn về trang chủ kèm hướng dẫn.
- **C-02 → L-22:** nhận mọi email thì hệ thống không còn xác minh được người đăng ký là SV UIT, và MSSV chỉ tự điền với email trường.
- **B-01:** chọn Custom Access Token Hook vì đúng khuyến nghị của Supabase (cookie do `@supabase/ssr` quản lý, phân quyền bằng claim, không dùng `user_metadata`), tái lập được (hàm SQL trong migration + bật trong `config.toml`), và `proxy.ts` không phải đọc database mỗi lần chuyển trang (`getClaims()` có xác minh chữ ký). Vai trò đổi chỉ có hiệu lực ở proxy khi token làm mới (≤ 1 giờ); không có lỗ hổng vì database vẫn kiểm tra theo `Profile`. Trước đó `proxy.ts` chặn route bằng cookie giả `uc_session` (JavaScript ghi, dạng `role:userId`) nên người đăng nhập thật bị đẩy về `/login`, và admin bị coi là chưa đăng nhập.
- **B-02:** lấy frontend làm chuẩn. Sửa một hàm `app.notify` (tính `link_path` từ loại + id) thay vì sửa 6 trigger. `Notification.category` là cột tự sinh nên đổi hàm xong phải tính lại bằng `alter table … alter column category set expression as (…)` (PostgreSQL 17).
- **B-03:** khách đọc hồ sơ / nhóm / thành viên nhưng không gửi kết nối, không đánh giá, không ghi gì. Cấp theo cột vì PostgREST báo lỗi khi chọn cột không được cấp, nên query của khách chỉ chọn cột công khai.
- **B-04:** chỉ áp dụng cho tệp của bài đăng; điều kiện chung là người xem phải xem được bài. Tệp kết nối không đổi (các bên + GV).
- **B-07:** dữ liệu mock của frontend là bộ dữ liệu thử duy nhất; UUID v5 cố định từ id mock để mọi máy cùng id; seed chạy bằng quyền `postgres` (chế độ hệ thống) để đặt trạng thái và mốc thời gian như mock. Test tự động giữ tài khoản riêng trong database tạm vì cần ca biên có kiểm soát.
- **B-08:** giới hạn 2 đề xuất cũ đếm không khóa nên hai yêu cầu gửi cùng lúc có thể cùng lọt; nhóm chọn bỏ giới hạn và quét spam theo cửa sổ trượt (không tạo báo cáo trùng cho cùng khoảng). Frontend khóa nút gửi khi đang xử lý để tránh bấm hai lần (không phải giới hạn).
- **B-09:** cộng tay 7 giờ ở ứng dụng và `current_date` (UTC) ở database làm hai nơi lệch ngày từ 00:00 đến 07:00 giờ VN. Database giữ UTC để không phụ thuộc cấu hình máy chủ.
- **B-10:** bài chờ duyệt bị xóa thì coi như chưa từng tồn tại với người duyệt (xóa cả thông báo cho GV); người đăng còn một dòng lịch sử. Bài có kết nối thì không xóa hẳn (khóa ngoại `on delete restrict`), xử lý theo B-11.
- **B-11:** quyết định ghi "phương án (a)" nhưng mô tả (vẫn cho xóa, kết nối còn, giữ thông tin bài) khớp phương án (b) cũ: mở quyền đọc cho các bên. Code làm **theo mô tả**. Bài đã xóa bị đóng băng nên nội dung còn lại là bản cập nhật cuối; cùng quy tắc cho bài bị ẩn. Yêu cầu đang chờ của bài đã xóa: chọn hướng an toàn (không chấp nhận được).
- **B-12:** trong truy vấn con, PostgreSQL tìm cột không ghi tên bảng ở bảng gần nhất trước, nên `where p.id = id` thành `p.id = p.id` (luôn đúng): mọi người đọc được kinh phí, thời hạn, liên kết… của bài chưa duyệt / đã xóa. Bài học: luôn ghi đủ tên bảng trong policy có truy vấn con.
- **B-05 / L-03:** "trưởng nhóm" tính tại thời điểm thao tác, áp dụng cho mọi thao tác của kết nối nhóm. Lỗi gốc: `v_team := new.applicant_id = v_uid` thành NULL với kết nối nhóm, nên mọi thành viên chấp nhận / hủy được (đã sửa ở `0004` bằng `coalesce(…, false)`).
- **L-01:** đổi tên giá trị enum thay vì thêm giá trị mới để không có hai giá trị trùng nghĩa; index một phần `uq_postreview_one_pending` vẫn đúng.
- **L-04 / L-05:** kiểm tra "đã hoàn thành thì phải có đánh giá" dùng constraint trigger `deferrable initially deferred`, vì `tg_review_conn_before` chỉ cho đánh giá kết nối **đã** hoàn thành nên không thể ghi đánh giá trước.
- **L-11:** bucket Storage chỉ đọc `SystemSetting` một lần lúc tạo bucket (mục 15).
- **L-15:** thêm `company_id` để luôn biết DN của kết nối (trước suy ra qua bài toán); kết nối không có bài toán thì không có trần kinh phí, nên không ghi giải ngân.
- **L-16:** thứ tự ở giao diện: tải tệp lên `connection-attachments/<id>/…` → ghi `Attachment` loại `termination_agreement` → hủy. Bước cuối lỗi thì tệp vẫn gắn với kết nối, thử lại dùng được.
- **L-21:** tham số nhảy thẳng: `/connections?open=<id>&tab=progress|description`, `/review?highlight=<post_id>`, `/groups?open=<team_id>`; đang đứng đúng trang thì chỉ tải lại phần dữ liệu đó.
- **L-23:** một câu chung để người ngoài không dò được email nào đã đăng ký.
- **L-24:** `otp_expiry` áp dụng cho mọi link / mã qua email (kể cả xác nhận đăng ký); mẫu email ghi "liên kết có hiệu lực 15 phút".
- **L-25 / L-18:** trưởng nhóm đăng và quản lý, cả nhóm đứng tên (thành viên hiện tại); chuyển quyền thì quyền quản lý chuyển theo.
- **L-27:** giữ quy tắc backend "từ hôm nay trở đi" thay cho "sau hôm nay" của FLOW cũ.
- **L-30:** chỉ khớp **chính xác** email đăng nhập (không theo một phần) để không ai dò được danh sách email; kết quả không trả email.
- **T-07:** chọn "người cuối cùng rời thì nhóm giải tán" thay vì thêm nút "Giải tán nhóm"; chặn khi còn kết nối để không bỏ dở sản phẩm / kết nối của nhóm.

## 23. Lịch sử giai đoạn 1

- **PR #3** `feat(backend): backend giai đoạn 1` (commit `ebca0a0`, merge vào `develop` ở `f09d265`), nhánh `feature/backend-giai-doan-1` tạo từ `fix/frontend-ui`, làm theo `HUONG-DAN-GITHUB.md` mục 7: không merge thẳng `UITConnect.v2`, chỉ mang phần backend thật sang (`supabase/`, `src/lib/supabase`, `services`, `queries`, `validation`, `tests/`), bỏ các trang thô (`/portfolio`, `/my-posts`, `/teams`, `/moderation`, `/dashboard`, `/profile`, `/company`, `/search`).
- Kiến trúc theo tài liệu "UIT Connect — Hướng dẫn triển khai website (Next.js, Supabase, Vercel)": ràng buộc + trigger + RLS trong PostgreSQL, rồi mã server Next.js; trình duyệt không bao giờ được tin. Database dựng trên `schema_tables.sql` + `schema_logic.sql` v1.1 của nhóm, chép nguyên văn; các migration tự viết trước đó bị bỏ để dùng đúng logic của nhóm.
- **9 chức năng giai đoạn 1:** đăng nhập / đăng ký / quên mật khẩu; tạo project / product / paper; tạo bài toán; gửi yêu cầu kết nối hai chiều; bảng theo dõi trạng thái; dashboard GV; trang chi tiết sản phẩm; trang chi tiết bài toán; tìm kiếm theo lĩnh vực. Kèm nhóm (mã tham gia, chuyển trưởng nhóm), hồ sơ, thông báo, tải tệp qua signed URL.
- **Bản đồ chức năng → mã nguồn (giai đoạn 1, các hàm `services` / `queries` vẫn dùng ở lớp nối):**

| Chức năng | Ghi (`src/lib/services`) | Đọc (`src/lib/queries`) |
|---|---|---|
| Tài khoản | Supabase Auth (`signUp` gửi metadata) | `src/lib/auth/session.ts` |
| Project / product / paper | `posts.ts`: `create_portfolio_item`, `update_post`; gửi duyệt lại = thêm dòng `PostReview` | `teams.ts` (`loadTeamOptions`), `catalog.ts`, `getPortfolioItem` |
| Bài toán | `create_business_problem`, `updatePost`, `deletePost`, `setPostHidden`, `resubmitPost`, `recordPostView` | `companies.ts`, `posts.ts` (`searchProblems`, `getProblem`) |
| Kết nối | `connections.ts`: INSERT `ConnectionRequest`, tệp proposal lên `connection-attachments` rồi INSERT `Attachment` | `getConnectionTtlOptions`, `getAttachmentLimits`, `listOpenCompanyProblems`, `tracking.ts` (`getPublishBoard`, `getConnectionBoard`) |
| Duyệt bài | `posts.ts` (`reviewPost`) | `dashboard.ts` (`getStaffDashboard`) |
| Chi tiết / tìm kiếm | `increment_post_view` | `searchPortfolio`, `searchProblems` (`search_tsv` + `app.f_unaccent`) |
| Nhóm, hồ sơ, thông báo | `accounts.ts` (nhóm, `updateProfile`, `upsertCompany`), `markNotificationsRead` | `teams.ts`, `companies.ts`, `notifications.ts` |

- **Đối chiếu FLOW với PR #3 (07/12/2026):** 16 luồng chính (17 dòng vì luồng 4 tách 4a / 4b): đáp ứng 6, một phần 9, chưa có 2 (4b DN kết nối tới sản phẩm, 6 sửa yêu cầu kết nối); luồng 11 và 14 đáp ứng nhưng có lỗi (B-10, B-11); lệch nặng nhất là luồng 7 (L-04) và 16 (T-01). Luồng phụ và phân quyền route: đáp ứng 2, một phần 5, chưa có 2. Giai đoạn 2 đã xử lý hết, trừ các mục ở mục 21.
- **Route cũ → route frontend:** `/my-posts` → `/manage/student-posts`, `/manage/company-posts`; `/portfolio/[id]` → `/products/[id]`; `/teams`, `/teams/[id]` → `/groups`, `/groups/[id]`; `/connections/[id]` → `/connections?open=<id>`; `/moderation`, `/dashboard` → `/review`; `/profile`, `/company` → `/settings/student`, `/settings/company`; sau đăng nhập `/dashboard` → `ROLE_HOME`; đăng xuất `/login` → `/`.
- **Luật giai đoạn 1 đã đổi ở giai đoạn 2:** chủ bài = người đăng (nay: trưởng nhóm với sản phẩm nhóm); mọi thành viên gửi kết nối thay nhóm, tối đa 2 đề xuất chờ (nay: chỉ trưởng nhóm, không giới hạn); mốc 50/75/100 do DN xác nhận (nay: 25/50/75/100 do phía SV báo); hoàn thành cần tên bàn giao + đủ mốc (nay: bắt buộc chấm sao); sửa bài đã duyệt giữ "Đã đăng" (nay: lượt duyệt mới); khách không đọc hồ sơ / nhóm (nay: đọc theo cột); GVHD chỉ cho Project; trạng thái `pending_review`; nhóm thông báo `team`.
- **Còn đúng từ giai đoạn 1:** không gia hạn kết nối; yêu cầu khác của cùng bài toán không tự bị từ chối khi một yêu cầu được chấp nhận; `contact_email` mặc định là email đăng ký, người dùng xóa trong hồ sơ nếu không muốn chia sẻ.
- **Kiểm thử giai đoạn 1:** `npm run build` thành công; `tsc --noEmit` không lỗi; `test:db` (PostgreSQL 16) 147/147; `test:backend` (PostgreSQL 16 + PostgREST 12) 28/28; `next start`: các trang công khai trả 200, trang cần đăng nhập chuyển hướng 307 đúng quy tắc.
