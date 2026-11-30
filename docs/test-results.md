# Kết quả kiểm thử — backend giai đoạn 1 (schema v1.1: tables + logic của nhóm)

Ngày chạy: 30/11/2026. Môi trường: PostgreSQL 16 cục bộ + bản giả lập phần Supabase (`supabase/tests/local/00_supabase_stub.sql`: schema `auth`, `storage`, role `anon`/`authenticated`, `auth.uid()`, quyền mặc định như project Supabase mới), PostgREST 12.2.3 (cùng phần mềm Supabase chạy ở `/rest/v1`). Không dùng secret key, không tắt RLS: mỗi tài khoản thử có JWT riêng nên trigger/RLS của `schema_logic.sql` thấy đúng `auth.uid()`.

## 1. Database: tables + logic + app_support + bản sửa — 147/147 PASS

`PGURL=… npm run test:db` — nạp 4 migration vào database trống, tạo tài khoản thử (sinh viên A, B, D, F email `@gm.uit.edu.vn`; A2 gmail; doanh nghiệp C, C2, E; giảng viên L; admin Q; X tự khai role admin), rồi ghi/đọc **thẳng bảng** như client:

| Nhóm | Nội dung chính |
|---|---|
| 1. Tài khoản | role từ metadata chỉ student/company; MSSV từ email UIT; `contact_email` = email đăng ký; đăng ký doanh nghiệp có tên công ty -> tự tạo `Company`; khoa từ `faculty_code`; không tự đổi role/MSSV/is_active; khách đọc được khoa, không đọc được hồ sơ, không ghi được |
| 2. Doanh nghiệp | 1 tài khoản = 1 công ty; ràng buộc người đại diện; `CompanyTag` nhận lĩnh vực, chặn ngôn ngữ lập trình; sinh viên không tạo công ty |
| 3. Nhóm | trưởng nhóm tự động; mời / nhận / từ chối / mời lại / thu hồi; chỉ mời sinh viên; không tự thêm active; không đổi `member_role` trực tiếp; chuyển quyền; trưởng nhóm không rời khi chưa chuyển quyền; mã tham gia (chỉ trưởng nhóm xem, client không đọc cột `join_code`, vào bằng mã, mã sai); thông báo |
| 4. Project/product/paper | ghi đủ bảng trong một giao dịch; lượt duyệt 01 tự tạo; khoa theo người đăng; GVHD phải là giảng viên; tác giả phải là thành viên; loại tag; không tự đổi trạng thái duyệt; người ngoài và thành viên khác không thấy bài chờ duyệt |
| 5. Bài toán | công ty của người đăng; hạn không ở quá khứ; `solve_status` do hệ thống |
| 6. Duyệt bài | chỉ staff; từ chối cần lý do đúng ngữ cảnh; gửi lại tạo lượt 02; chặn gửi lại khi đang chờ / đã duyệt / không được phép; sửa bài đã duyệt giữ "Đã đăng"; chỉ người đăng sửa được; khách đọc bài đã duyệt |
| 7. Tìm kiếm | lọc nhãn, từ khóa không dấu, tìm sinh viên theo tên/MSSV |
| 8. Gửi kết nối | thành viên thường gửi thay mặt nhóm; trùng yêu cầu; tối đa 2 đề xuất chờ; cá nhân phải tự gửi; bài toán quá hạn; thư ngỏ ≥ 10 ký tự; doanh nghiệp chỉ mời bằng bài toán của mình |
| 9. Vòng đời kết nối | chỉ bên nhận chấp nhận; chỉ người gửi rút; từ chối cần lý do; người tham gia (thành viên + đại diện DN + GVHD); mốc 50/75/100; hạn dự kiến theo ước lượng; một bài toán một kết nối đang thực hiện; một sinh viên một đề tài; không tự sửa mốc thời gian; mốc theo thứ tự, giải ngân ≤ kinh phí; hoàn thành cần đủ mốc + tên bàn giao; phía sinh viên hủy có lý do -> bài toán mở lại; **thành viên thường không chấp nhận lời mời thay trưởng nhóm** (bản sửa 0004) |
| 10. Tệp đính kèm | MIME + dung lượng; chỉ người đăng bài / các bên kết nối thêm và đọc |
| 11. Định kỳ | `app.expire_overdue()` hết hạn duyệt / yêu cầu / lời mời; gửi lại bài hết hạn; `app.send_reminders()` nhắc bài toán còn 7 ngày, không nhắc trùng |
| 12. Dashboard, thông báo, quản trị | view theo RLS; chỉ đánh dấu đã đọc; ẩn / xóa mềm; admin khóa tài khoản -> người khác không thấy hồ sơ |

## 2. Backend qua supabase-js → PostgREST → PostgreSQL — 28/28 PASS

`PGURL=… POSTGREST_BIN=… npm run test:backend` — gọi đúng `lib/services/*`, `lib/queries/*` và Zod mà Server Action dùng.

| # | Phép thử | Kết quả |
|---|---|---|
| 1 | Zod đăng ký: chỉ student/company; phải đồng ý điều khoản; doanh nghiệp có thể khai tên công ty | PASS |
| 2 | Hồ sơ doanh nghiệp: tạo, cập nhật, sinh viên không tạo được | PASS |
| 3 | Hồ sơ cá nhân: chỉ sửa cột cho phép | PASS |
| 4 | Nhóm: tạo, mời, nhận lời, từ chối, tìm theo tên không dấu/MSSV | PASS |
| 5 | Mã tham gia nhóm: trưởng nhóm bật/tắt, sinh viên vào bằng mã, người ngoài không xem được mã | PASS |
| 6 | Form hợp lệ -> chờ duyệt, ghi nhãn/tác giả/liên kết/kết quả nổi bật | PASS |
| 7 | Product thuộc project; paper đứng riêng; lỗi tiếng Việt khi sai | PASS |
| 8 | Form hợp lệ -> chờ duyệt, ghi yêu cầu/bàn giao/quyền lợi | PASS |
| 9 | Thiếu thông tin / thời hạn quá khứ báo lỗi; sinh viên không đăng được | PASS |
| 10 | Giảng viên duyệt/từ chối có lý do; sinh viên không duyệt được | PASS |
| 11 | Bảng publish của sinh viên: đã đăng / bị từ chối (kèm lý do) / được gửi lại hay không | PASS |
| 12 | Sửa bài bị từ chối rồi gửi duyệt lại (lần gửi 02); sửa bài đã đăng giữ nguyên trạng thái | PASS |
| 13 | Lọc nhãn, từ khóa có/không dấu, loại bài | PASS |
| 14 | Chi tiết sản phẩm: nhóm, thành viên, project cha/con | PASS |
| 15 | Chi tiết bài toán: doanh nghiệp đăng, đại diện, nội dung | PASS |
| 16 | Thời hạn phản hồi từ SystemSetting | PASS |
| 17 | Trưởng nhóm gửi theo nhóm kèm đề xuất + liên kết proposal | PASS |
| 18 | Thành viên thường gửi được thay mặt nhóm; thời hạn sai / tệp sai đường dẫn bị chặn | PASS |
| 19 | Kết nối cá nhân + nhóm khác cùng bài toán | PASS |
| 20 | Doanh nghiệp mời sinh viên cá nhân / mời nhóm (thư ngỏ >= 10 ký tự) | PASS |
| 21 | Đồng ý -> đang thực hiện, người tham gia, mốc 50/75/100; bài toán không nhận kết nối thứ hai | PASS |
| 22 | Từ chối cần lý do; tối đa 2 đề xuất chờ; 1 đề tài/sinh viên; chỉ người gửi rút | PASS |
| 23 | Mốc tiến độ theo thứ tự, giải ngân ≤ kinh phí, hoàn thành cần đủ mốc + tên bàn giao | PASS |
| 24 | Phía sinh viên (trưởng nhóm) hủy kết nối có lý do đúng ngữ cảnh -> bài toán mở lại | PASS |
| 25 | Sinh viên: đủ trạng thái, không thấy của người khác | PASS |
| 26 | Việc cần làm: bên nhận phải phản hồi (doanh nghiệp / trưởng nhóm / sinh viên cá nhân) | PASS |
| 27 | Thống kê theo trạng thái, thời gian, tiến độ, hàng đợi duyệt | PASS |
| 28 | Ẩn bài -> khỏi danh mục; xóa mềm; đánh dấu đã đọc | PASS |

## 3. Trang Next.js — smoke test 51 lượt PASS

Next dev trên dữ liệu của bộ test backend, qua cổng giả Supabase (`/rest/v1` → PostgREST, `/auth/v1/user` đọc JWT), cookie phiên từng vai trò: khách (bị chuyển về đăng nhập; trang đăng ký đọc được danh sách khoa), sinh viên A (danh mục, thêm/sửa bài, paper bị từ chối không được gửi lại, bài toán có Tạo kết nối, nhóm có mã tham gia, hai bảng theo dõi, chi tiết kết nối, thông báo, hồ sơ), sinh viên B (không vào được trang sửa bài của A), doanh nghiệp C / C2, sinh viên D, giảng viên L, admin Q. Trang của người không có quyền trả 404.

## 4. Chất lượng mã

| Lệnh | Kết quả |
|---|---|
| `npx tsc --noEmit` | 0 lỗi (gồm cả `tests/`) |
| `npx eslint .` | 0 lỗi, 0 cảnh báo |

`npm audit`: `next` 16.0.0–16.4.4 có cảnh báo mức *moderate*; bản sửa là 16.4.6 — nên nâng cấp trong một commit riêng.

## Lỗi tìm ra trong `schema_logic.sql`

1. `app.tg_cr_before_update`: `v_team` thành NULL với kết nối theo nhóm (vì `applicant_id` NULL), nên điều kiện chặn không chạy và mọi thành viên chấp nhận được lời mời / hủy được kết nối. Đã sửa bằng `20261130000004_fix_cr_receiver_null.sql` (bộ test backend phát hiện: "thành viên thường không hủy được" thất bại trước khi sửa).

## Việc còn lại khi có project Supabase thật

- [ ] Reset database, bật pg_cron, chạy 4 migration; kiểm tra 25 bảng, 2 lịch cron (`uit_expire_overdue`, `uit_send_reminders`), 2 bucket private.
- [ ] Sinh lại `src/types/database.ts` bằng `npx supabase gen types typescript --linked` và so khác biệt.
- [ ] Đăng ký / đăng nhập / quên mật khẩu thật (Redirect URLs + mẫu email trỏ `/auth/confirm`).
- [ ] Tải tệp proposal thật lên Storage và tải về bằng signed URL.
