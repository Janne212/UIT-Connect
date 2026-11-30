# Kết quả kiểm thử — backend giai đoạn 1 (schema v1.1)

Ngày chạy: 30/11/2026. Môi trường: PostgreSQL 16 cục bộ + bản giả lập phần Supabase (`supabase/tests/local/00_supabase_stub.sql`: schema `auth`, `storage`, role `anon`/`authenticated`, `auth.uid()`), PostgREST 12.2.3 (cùng phần mềm Supabase chạy ở `/rest/v1`). Không dùng secret key, không tắt RLS: mỗi tài khoản thử có JWT riêng nên RLS/RPC thấy đúng `auth.uid()`.

## 1. Database: migration + trigger + RLS + RPC — 141/141 PASS

`PGURL=… npm run test:db` — nạp 7 migration vào database trống `uitc_test`, tạo tài khoản thử (sinh viên A, B, D email `@gm.uit.edu.vn`; A2 gmail; doanh nghiệp C, C2; giảng viên L; admin Q; X tự khai role admin trong metadata), rồi chạy `20_tests.sql`:

| Nhóm | Nội dung chính |
|---|---|
| 1. Tài khoản | role từ metadata chỉ nhận student/company (X thành student); MSSV từ email UIT; không tự đổi role/is_active |
| 2. Doanh nghiệp | 1 tài khoản = 1 công ty; sinh viên không tạo được; ràng buộc người đại diện |
| 3. Nhóm + lời mời | người tạo là nhóm trưởng; mời / nhận / từ chối / thu hồi; chỉ sinh viên; chuyển nhóm trưởng; rời nhóm |
| 4. Project/product/paper | RPC ghi đủ bảng; GVHD phải là giảng viên; tác giả phải là thành viên; loại tag hợp lệ; người ngoài không thấy bài chờ duyệt |
| 5. Bài toán | công ty của người tạo; hạn ≥ hôm nay; sinh viên không đăng được |
| 6. Duyệt bài | chỉ giảng viên/admin; lý do đúng ngữ cảnh; gửi lại / không cho gửi lại; `published_at` |
| 7. Tìm kiếm | lọc tag, từ khóa không dấu |
| 8. Gửi kết nối | cá nhân / nhóm; doanh nghiệp mời; trùng yêu cầu; thời hạn hợp lệ; sản phẩm phải đã duyệt |
| 9. Phản hồi, rút, mốc, kết thúc | máy trạng thái; tự từ chối yêu cầu khác; 1 kết nối đang thực hiện/sinh viên; mốc theo thứ tự; giải ngân ≤ kinh phí; hoàn thành cần đủ mốc; dừng cần lý do |
| 10. Tệp đính kèm | MIME + dung lượng theo SystemSetting; chỉ người có quyền thêm |
| 11. Hết hạn tự động | `app.fn_expire_overdue()` hết hạn duyệt / yêu cầu / lời mời, nhắc quá hạn, không gửi trùng |
| 12. Dashboard, thông báo, xóa, quản trị | view theo RLS; chỉ sửa `read_at`; xóa mềm; khóa tài khoản chặn ghi |

## 2. Backend qua supabase-js → PostgREST → PostgreSQL — 27/27 PASS

`PGURL=… POSTGREST_BIN=… npm run test:backend` — gọi đúng `lib/services/*`, `lib/queries/*` và Zod mà Server Action dùng.

| # | Phép thử | Kết quả |
|---|---|---|
| 1 | Zod đăng ký: chỉ student/company; doanh nghiệp điền hồ sơ ngay hoặc để sau | PASS |
| 2 | Hồ sơ doanh nghiệp: tạo, cập nhật, sinh viên không tạo được | PASS |
| 3 | Hồ sơ cá nhân: chỉ sửa cột cho phép | PASS |
| 4 | Nhóm: tạo, mời, nhận lời, từ chối, tìm theo tên không dấu/MSSV | PASS |
| 5 | Form hợp lệ -> chờ duyệt, ghi nhãn/tác giả/liên kết/kết quả nổi bật | PASS |
| 6 | Product thuộc project; paper đứng riêng; lỗi tiếng Việt khi sai | PASS |
| 7 | Form hợp lệ -> chờ duyệt, ghi yêu cầu/bàn giao/quyền lợi | PASS |
| 8 | Thiếu thông tin / thời hạn quá khứ báo lỗi; sinh viên không đăng được | PASS |
| 9 | Giảng viên duyệt/từ chối có lý do; sinh viên không duyệt được | PASS |
| 10 | Bảng publish của sinh viên: đã đăng / bị từ chối (kèm lý do) / được gửi lại hay không | PASS |
| 11 | Sửa bài bị từ chối -> Publish lại (lần gửi 02) -> được duyệt | PASS |
| 12 | Lọc nhãn, từ khóa có/không dấu, loại bài | PASS |
| 13 | Chi tiết sản phẩm: nhóm, thành viên, project cha/con | PASS |
| 14 | Chi tiết bài toán: doanh nghiệp đăng, đại diện, nội dung | PASS |
| 15 | Thời hạn phản hồi từ SystemSetting | PASS |
| 16 | Trưởng nhóm gửi theo nhóm kèm đề xuất + liên kết proposal | PASS |
| 17 | Thành viên thường / thời hạn sai / tệp sai đường dẫn bị chặn | PASS |
| 18 | Kết nối cá nhân + nhóm khác cùng bài toán | PASS |
| 19 | Doanh nghiệp mời sinh viên cá nhân / mời nhóm (thư ngỏ >= 10 ký tự) | PASS |
| 20 | Đồng ý -> đang thực hiện, sinh mốc 50/75/100, đóng yêu cầu chờ khác | PASS |
| 21 | Từ chối cần lý do; 1 đề tài/sinh viên; rút lời mời | PASS |
| 22 | Mốc tiến độ theo thứ tự, giải ngân ≤ kinh phí, hoàn thành cần đủ mốc + tên bàn giao | PASS |
| 23 | Dừng kết nối cần lý do đúng ngữ cảnh -> bài toán mở lại | PASS |
| 24 | Sinh viên: đủ trạng thái, không thấy của người khác | PASS |
| 25 | Việc cần làm: bên nhận phải phản hồi (doanh nghiệp / trưởng nhóm / sinh viên cá nhân) | PASS |
| 26 | Thống kê theo trạng thái, thời gian, tiến độ, hàng đợi duyệt | PASS |
| 27 | Ẩn bài -> khỏi danh mục; xóa mềm; đánh dấu đã đọc | PASS |

## 3. Trang Next.js — smoke test 50 lượt PASS

Chạy Next dev trên dữ liệu của bộ test backend, qua một cổng giả Supabase (`/rest/v1` → PostgREST, `/auth/v1/user` đọc JWT), với cookie phiên của từng vai trò:

- Chưa đăng nhập → `/dashboard` chuyển về `/login`.
- Sinh viên A: trang chủ, tìm kiếm, danh mục, thêm bài, chi tiết + sửa project, paper bị từ chối (hiện lý do), chi tiết bài toán (có **Tạo kết nối** cá nhân/nhóm), nhóm (mời theo tên/MSSV), `/my-posts` + lọc, `/connections` + lọc, chi tiết kết nối đã hoàn thành (tiến độ) / đang chờ (rút) / đã dừng (lý do), thông báo theo tab, hồ sơ (MSSV).
- Doanh nghiệp C: hồ sơ DN (người đại diện), đăng/sửa bài toán, chi tiết project (**Tạo kết nối**), product đã xóa → 404, trang nhóm, bảng theo dõi, phản hồi yêu cầu; kết nối của doanh nghiệp khác → 404.
- Doanh nghiệp C2 / sinh viên D: kết nối cá nhân (bên gửi thấy **Rút yêu cầu**, bên nhận thấy lý do từ chối).
- Giảng viên L, admin Q: dashboard quản lý, hàng đợi duyệt.
- `/attachments/[id]` → chuyển tới signed URL.

## 4. Chất lượng mã

| Lệnh | Kết quả |
|---|---|
| `npx tsc --noEmit` | 0 lỗi |
| `npx eslint .` | 0 lỗi, 0 cảnh báo |
| `npm run build` | biên dịch xong cả 26 trang + route; Next.js 16.4.3 dừng ở thông báo bảo mật (xem dưới) |

`npm audit`: `next` 16.0.0–16.4.4 có cảnh báo mức *moderate* (rò rỉ cache khi dùng `use cache`, bỏ qua kiểm tra SVG của image optimizer…). Bản sửa là 16.4.6 — nên nâng cấp trong một commit riêng rồi chạy lại các bước trên.

## Việc còn lại khi có project Supabase thật

- [ ] **Reset database** (schema v1.1 thay toàn bộ bảng), bật pg_cron, chạy 7 migration; kiểm tra 25 bảng, cron `uitconnect_expire_overdue`, 2 bucket private.
- [ ] Sinh lại `src/types/database.ts` bằng `npx supabase gen types typescript --linked` và so khác biệt (bản hiện tại sinh bằng postgres-meta từ database cục bộ).
- [ ] Đăng ký / đăng nhập / quên mật khẩu thật (Redirect URLs + mẫu email trỏ `/auth/confirm`).
- [ ] Tải tệp proposal thật lên Storage và tải về bằng signed URL.
