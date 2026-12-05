# Đối chiếu frontend (`fix/frontend-ui`) với backend giai đoạn 1

Nhánh `feature/backend-giai-doan-1` tạo từ `fix/frontend-ui` (bản frontend mới nhất), làm đúng mục 7 của `HUONG-DAN-GITHUB.md`:
**không merge thẳng `UITConnect.v2`**, chỉ mang phần backend thật sang, bỏ các trang thô.

## 1. Đã mang sang

| Phần | Vị trí | Ghi chú |
|---|---|---|
| Database | `supabase/migrations/0001…0004` | `schema_tables.sql` + `schema_logic.sql` v1.1 của nhóm (chép nguyên văn), `app_support`, sửa lỗi NULL kết nối nhóm |
| Kết nối Supabase | `src/lib/supabase/*` | `proxy.ts` giờ **chỉ làm mới phiên**; chặn route vẫn do `src/proxy.ts` + `src/constants/roles.ts` của frontend |
| Ghi dữ liệu | `src/lib/services/*` | Gọi bảng/RPC; trigger + RLS là chốt chặn |
| Đọc dữ liệu | `src/lib/queries/*` | |
| Kiểm tra đầu vào | `src/lib/validation/*` | Zod |
| Server Actions | `src/server/actions/{auth,posts,connections,moderation,accounts}.ts` | Chuyển từ các trang thô; đường dẫn sau khi lưu đổi sang route của frontend (bảng dưới) |
| Route phụ | `src/app/auth/confirm`, `src/app/attachments/[id]` | Xác nhận email / đặt lại mật khẩu; tải tệp qua signed URL |
| Kiểu dữ liệu | `src/types/database.ts`, `src/types/backend.ts` | Tách khỏi `src/types/index.ts` của frontend để không đụng nhau (`Role` frontend không có `admin`) |
| Kiểm thử | `supabase/tests/local`, `tests/backend` | `npm run test:db`, `npm run test:backend` |

**Chưa có `.env.local` (khóa Supabase) thì giao diện chạy bằng dữ liệu giả như cũ**, không thay đổi gì trên màn hình.

### Đường dẫn đã đổi trong Server Actions

| Backend cũ (trang thô) | Frontend |
|---|---|
| `/my-posts` | `/manage/student-posts`, `/manage/company-posts` |
| `/portfolio/[id]` | `/products/[id]` |
| `/teams`, `/teams/[id]` | `/groups`, `/groups/[id]` |
| `/connections/[id]` | `/connections?open=<id>` (popup chi tiết) |
| `/moderation`, `/dashboard` | `/review` |
| `/profile`, `/company` | `/settings/student`, `/settings/company` |
| Sau đăng nhập: `/dashboard` | Trang chính theo vai trò (`ROLE_HOME`): SV `/problems`, DN `/products`, GV/admin `/review` |
| Đăng xuất: `/login` | `/` (đúng FLOW mục 3) |

## 2. Ghép `src/api/*.ts` (việc tiếp theo)

Frontend đọc dữ liệu giả **đồng bộ** ở nhiều chỗ (`read()` trong component, `getProblemState`, `connectionStats`), nên không thể chỉ thay thân hàm. Mỗi module cần: (1) Server Action trả đúng kiểu trong `src/types/index.ts`, (2) bỏ chỗ đọc `read()` trực tiếp trong component.

| `src/api` | Backend dùng |
|---|---|
| `auth.ts` login / registerStudent / registerCompany / logout / forgot | `server/actions/auth.ts` → `signIn`, `signUp`, `signOut`, `requestPasswordReset` |
| `problems.ts` list / get / create / update / delete / setHidden / resubmit / incrementViews | `queries/posts.ts` (`searchProblems`, `getProblem`), `services/posts.ts` (`createProblem`, `updatePost`, `deletePost`, `setPostHidden`, `resubmitPost`, `recordPostView`) |
| `products.ts` (tương tự) | `searchPortfolio`, `getPortfolioItem`, `createPortfolioItem`, … |
| `posts.ts` approvePost / rejectPost | `services/posts.ts → reviewPost`, `queries/dashboard.ts` |
| `connections.ts` create / withdraw / accept / reject / cancel / complete | `services/connections.ts` |
| `groups.ts` | `services/accounts.ts` (nhóm), `queries/teams.ts` |
| `notifications.ts` | `queries/notifications.ts`, `markNotificationsRead` |
| `users.ts` | `queries/companies.ts`, `updateProfile`, `upsertCompany` |

## 3. Chỗ frontend lệch với logic database — nhóm cần chốt

Database (`schema_logic.sql`) là chốt chặn cuối, nên nếu giữ như frontend thì phải sửa logic, còn không thì sửa giao diện.

| # | Chỗ | Frontend (`docs/FLOW.md`) | Database v1.1 |
|---|---|---|---|
| 1 | Trạng thái bài | `pending / approved / rejected / hidden` | `review_status`: `pending_review / approved / rejected / expired` + cờ ẩn riêng. Frontend thiếu **expired** (hết hạn duyệt) |
| 2 | Sửa bài **đã duyệt** (mục 15) | Quay về Chờ duyệt, tạm ẩn | Giữ "Đã đăng", không cần duyệt lại |
| 3 | Kết nối theo nhóm (mục 4a) | Chỉ **trưởng nhóm** gửi | **Mọi thành viên** gửi thay mặt nhóm |
| 4 | Tiến trình (mục 7) | 3 giai đoạn; SV/trưởng nhóm báo 25/50/75/100% | Mốc 50/75/100, **doanh nghiệp** xác nhận mốc |
| 5 | Hoàn thành kết nối | Bắt buộc chấm sao 1–5 | Đánh giá (`ConnectionReview`) là **giai đoạn 2**; giai đoạn 1 cần tên sản phẩm bàn giao + đủ mốc |
| 6 | Chỉnh sửa nội dung yêu cầu kết nối (mục 6) | Có | Chưa có hàm sửa; cần thêm RPC/policy UPDATE nếu giữ |
| 7 | Rút yêu cầu (mục 5) | Xoá hẳn | Đổi trạng thái `withdrawn` (vẫn lưu lịch sử) |
| 8 | Đăng ký DN | Tên DN, email, SĐT, website | Cần thêm **họ tên người đại diện** (`full_name` bắt buộc) |
| 9 | Đăng ký SV | Một ô "Khoa/Chuyên ngành" | `faculty_code` (danh mục khoa) + `major` riêng |
| 10 | Hình thức hợp tác | Chữ tự do | Enum `research_funded / research_unfunded / internship / other` |
| 11 | Tệp đính kèm | JPG, PNG, PDF ≤ 10MB | PDF, JPG, PNG, DOCX, XLSX, PPTX, ZIP; hạn mức theo `SystemSetting` |
| 12 | Đặt lại mật khẩu | Chỉ có `/forgot-password` | Liên kết trong email mở `/reset-password` → **frontend cần thêm trang này** (gọi `updatePassword`) |
| 13 | Vai trò `admin` | Không có | Có; đã cho admin về `/review` như giảng viên |
| 14 | Đăng nhập Google/Apple | Nút chờ backend | Giai đoạn 2 |

## 4. Kết quả kiểm thử trên nhánh này

| Lệnh | Kết quả |
|---|---|
| `npm run build` | Thành công (Next.js 16), đủ route của frontend + `/auth/confirm`, `/attachments/[id]` |
| `npx tsc --noEmit` | Không lỗi |
| `npm run test:db` (PostgreSQL 16) | 4 migration chạy sạch, **147/147** kiểm tra trigger/RLS/RPC PASS |
| `npm run test:backend` (PostgreSQL 16 + PostgREST 12, đúng phần mềm Supabase dùng) | **28/28** test end-to-end 9 chức năng PASS |
| `next start` + mở trang | `/`, `/problems`, `/products`, `/login`, `/register/student` trả 200; trang cần đăng nhập chuyển hướng 307 đúng quy tắc |

Chạy lại trên máy:

```bash
npm install
PGURL=postgres://postgres:<mật khẩu>@localhost:5432/postgres npm run test:db
PGURL=... POSTGREST_BIN=/đường/dẫn/postgrest npm run test:backend
```

Chạy với Supabase thật: tạo `.env.local` theo `.env.example`, reset database của project rồi chạy 4 file trong `supabase/migrations/` theo thứ tự.
