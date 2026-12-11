# CLAUDE.md — UIT Connect

> Tài liệu chính của repo cho thành viên nhóm và Claude Code. File này được **nạp vào mọi phiên** của Claude Code nên chỉ giữ điều cần dùng mọi lúc (dưới 40.000 ký tự); phần chi tiết nằm ở `docs/` (bảng dưới), đọc khi cần.
> Bộ tài liệu gộp ngày 08/12/2026 từ 8 tài liệu cũ (đã xóa; tên ở D-11, `docs/TRANG-THAI.md`) và đã đối chiếu với code của nhánh `feature/backend-giai-doan-2`.
> **Tài liệu khác code thì code đúng:** luật dữ liệu theo `supabase/migrations/` (hàm / trigger lấy bản ở migration mới nhất), giao diện theo `src/`. Sửa code làm đổi hành vi thì sửa tài liệu tương ứng trong cùng PR.

**Ký hiệu.** SV = sinh viên, DN = doanh nghiệp, GV = giảng viên, khách = người chưa đăng nhập.
Mã: `C` quyết định đã chốt · `B` lỗi trong code PR #3 · `L` lệch frontend ↔ backend · `T` chức năng FLOW mà backend thiếu · `S` lỗi tìm thấy khi chạy Supabase local · `U` góp ý giao diện · `Q` quy trình · `D` tồn đọng tìm thấy khi gộp tài liệu. Chú thích trong code và migration ghi `FLAW <mã>` theo tên tài liệu cũ; tra mã ở `docs/TRANG-THAI.md` (mục 20 đã sửa, 21 chưa sửa, 22 lý do).

## Bộ tài liệu

Số mục đánh liên tục qua các file, nên "mục 13.3" luôn chỉ đúng một chỗ.

| File | Mục | Nội dung | Đọc khi |
|---|---|---|---|
| `CLAUDE.md` | 1–11 | Quy tắc làm việc, git, môi trường, kiến trúc, đặt tên, mẫu code, bảo mật, migration; tóm tắt luật nghiệp vụ | Luôn được nạp |
| `docs/MOI-TRUONG.md` | 4–6 (chi tiết) | Cài Supabase local / thật, chạy kiểm thử, kết quả gần nhất, tài khoản thử, mock | Cài đặt, chạy test, nạp mock |
| `docs/NGHIEP-VU.md` | 12–18 | Phân quyền (ma trận, vai trò ở lớp nối, route), vòng đời trạng thái, quy tắc nghiệp vụ, `SystemSetting`, dữ liệu / tìm kiếm / tệp / thông báo / thời gian, hợp đồng ghi dữ liệu, UCAI | Sửa luật, quyền, RPC, trigger, thông báo |
| `docs/LUONG-CHUC-NANG.md` | 19 | Luồng giao diện theo vai trò: màn hình, các bước, kết quả, file code | Sửa màn hình hay luồng |
| `docs/TRANG-THAI.md` | 20–23 | Đã sửa, chưa sửa / tồn đọng, lý do quyết định, lịch sử giai đoạn 1 | Trước khi sửa lỗi hay làm chức năng mới |
| `docs/TESTCASES.md` | Phần A–C (đánh số riêng) | Test case toàn website (bài thực hành 5 IE104): chiến lược, ca chi tiết, truy vết, hồi quy, thống kê | Viết hay chạy test, xem test case của chức năng đang sửa |
| `HUONG-DAN-GITHUB.md` (chỉ trên nhánh `main`) | | Quy trình git của nhóm | Tóm tắt ở mục 3 |

---

# A. LÀM VIỆC VỚI REPO

## 1. Tổng quan

- **Sản phẩm:** nền tảng kết nối bài toán của doanh nghiệp với project / product / paper của sinh viên UIT; giảng viên duyệt bài đăng.
- **Công nghệ:** Next.js 16 (App Router, Turbopack, chặn route ở `src/proxy.ts`), React 19, TypeScript, Zod 4; Supabase (PostgreSQL 17, RLS, RPC, trigger, pg_cron, Storage, Realtime, Custom Access Token Hook); PostgREST 12.
- **Hai chế độ chạy**, chọn theo biến môi trường (`BACKEND` trong `src/api/backend/config.ts`; `isSupabaseConfigured()` trong `src/lib/supabase/proxy.ts`):
  - **Dữ liệu mẫu** (chưa có `NEXT_PUBLIC_SUPABASE_URL` + `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`): dữ liệu giả trong trình duyệt (`src/api/mock`, localStorage `uit-connect:mock-db:v5`), cookie phiên giả, thanh đổi vai trò dev (`src/components/shared/dev-role-switcher/`; có nút đổi bộ dữ liệu Nhiều / Ít / Mới lập, U-41).
  - **Supabase** (có cả hai biến): `src/api/*.ts` gọi lớp nối (mục 7), đăng nhập bằng Supabase Auth, quyền do RLS quyết định.

| Lệnh | Việc |
|---|---|
| `npm run dev` | `next dev --experimental-https`, mở `https://localhost:3000` (chứng chỉ tự ký trong `certificates/`, không commit; `curl` cần `-k`) |
| `npm run build` | Build production, bắt buộc trước khi mở PR |
| `npm run typecheck`, `npm run lint` | Cả hai đều là `tsc --noEmit` (repo chưa có ESLint) |
| `npm run format` | Prettier cho `src/**/*.{ts,tsx,css}` |
| `npm run test:db`, `npm run test:backend`, `npm run test:ucai` | Kiểm thử database / end-to-end / UCAI (mục 5) |
| `npm run seed:gen`, `npm run seed:check` | Sinh lại / kiểm tra `supabase/seed/01_demo.sql` khớp `src/api/mock/seed.ts` |
| `npm run mock:small`, `mock:large`, `mock:demo`, `mock:status` | Reset database **local** rồi nạp bộ mock (mục 6) |

## 2. Quy tắc chung khi viết / sửa code

**Trước khi sửa**
1. Đọc mục liên quan của bộ tài liệu (bảng đầu file), rồi đọc code thật: component, `src/api/*.ts`, `src/server/bridge/*`, service / query, và migration **mới nhất** định nghĩa hàm hay trigger đó (`grep -n "function app.<tên>" supabase/migrations/*.sql`, lấy file cuối cùng).
2. Tìm mọi nơi dùng trước khi đổi tên, tham số hay kiểu trả về (`grep` cả `src/`, `tests/`, `scripts/`, `supabase/`).
3. Muốn đổi luật nghiệp vụ đã chốt (mục 12–19 ở `docs/NGHIEP-VU.md`, `docs/LUONG-CHUC-NANG.md`) thì hỏi nhóm / người giao việc trước, không tự đổi.

**Khi sửa**
4. Giữ hợp đồng `src/api/*.ts`: tên hàm, tham số, kiểu trả về (`src/types/index.ts`) không đổi; component chỉ gọi `src/api`. Mọi thay đổi phải chạy được ở **cả hai chế độ**: sửa cả nhánh dữ liệu mẫu (`src/api/mock`) lẫn nhánh `if (BACKEND)`.
5. Luật nghiệp vụ và phân quyền đặt ở database trước (CHECK, UNIQUE, trigger, RLS, GRANT theo cột, RPC), rồi mới phản chiếu ở Zod và giao diện để báo lỗi sớm. Kiểm tra ở giao diện hay `requireUser` không bao giờ là chốt chặn duy nhất.
6. Database chỉ thay đổi bằng migration mới (mục 11). Đổi schema thì cập nhật luôn `src/types/database.ts`, Zod, câu lỗi trong `src/lib/errors.ts`, test và `docs/NGHIEP-VU.md`.
7. Cột dẫn xuất do trigger giữ (`Post.review_status`, `published_at`, `search_owner`, `BusinessProblem.solve_status`, các mốc thời gian của kết nối…) chỉ hệ thống ghi. Nạp dữ liệu khi tắt trigger (`session_replication_role = replica`) thì phải tự tính lại, ví dụ `app.refresh_post_owner(...)`.
8. Chữ hiện cho người dùng và câu báo lỗi viết **tiếng Việt có dấu**. `raise exception` trong SQL viết tiếng Việt có dấu, đúng `errcode` (mục 9). Không đưa lỗi gốc của Postgres / PostgREST ra giao diện.
9. Không ghi số cứng cho tham số nghiệp vụ: đọc `SystemSetting` (`docs/NGHIEP-VU.md` mục 15); giá trị dự phòng trong code phải khớp bảng.
10. Thời gian: lưu UTC; "hôm nay" tính theo giờ Việt Nam bằng `src/lib/time.ts` (ứng dụng) và `app.today_vn()` (SQL). Không dùng `current_date`, không cộng tay 7 giờ.
11. Danh sách có thể lớn (bài, kết nối, thông báo) phải phân trang ở server (lớp nối tối đa 60 dòng / trang), không tải cả bảng về trình duyệt. Truy vấn mới trên `Post` (khoảng 56.000 dòng với `SEED=large`) kiểm tra bằng `explain analyze`.
12. Mã chỉ chạy ở server thì `import 'server-only'`. Client Supabase của trình duyệt chỉ dùng cho Storage và Realtime.
13. Giao diện: dùng lại component có sẵn (`src/components/ui`, `src/components/shared`, `src/features/management/components/form-shared.tsx`: `FormSection`, `useDraftAutosave`, `sameValues`), giữ đúng Figma. Quyền route chỉ khai báo ở `src/constants/roles.ts`. Màn hình đọc dữ liệu bằng `useApi` phải xử lý cả `loading` lẫn `error` (lỗi: `LoadError` + `reload`, xem D-02). Nút gọi thao tác ghi phải khóa khi đang gửi và báo lỗi (toast / câu dưới ô), không để lỗi văng ra; chỉ báo thành công khi thao tác thành công (`useAction.run` trả `undefined` khi lỗi; xem D-15).
    Màu: chỉ dùng token của `@theme` (`globals.css`), không ghi mã màu cứng, để giao diện tối (U-18, `html[data-theme='dark']`) tự đổi theo: chữ trên nền màu đậm dùng `text-on-brand` (không `text-white`), lớp phủ dùng `bg-overlay/…`, `bg-white` là màu nền thẻ (tối thì thành xanh đậm); chỗ bắt buộc màu riêng thì thêm biến thể `dark:`.
    Chuyển động (U-35): dùng `animate-*` và `ease-smooth` có sẵn ở `globals.css` (không đường cong nảy); popup / menu / danh sách thả xuống mới dùng `usePresence` (`src/hooks/use-presence.ts`) để có hiệu ứng đóng; khối hiện dần khi cuộn dùng `Reveal`; mọi hiệu ứng phải tắt được khi người dùng bật "giảm chuyển động".
    Tiêu đề (U-37): h1, h2 tự `text-wrap: balance`, h3, h4 tự `pretty` (`globals.css`); tiêu đề cắt bằng `line-clamp` thêm `text-wrap`. Không dùng `text-balance` cho chữ trong khung hẹp (thẻ, cột): dòng bị bẻ ở khoảng nửa khung.
    Chờ tải, ảnh (U-39): khung chờ dùng `Skeleton`, `SkeletonText` (`src/components/ui/skeleton/`) theo đúng hình dạng nội dung thật, bọc ngoài bằng `SkeletonRegion` (báo "Đang tải…" cho trình đọc màn hình, quá 6 giây thì báo "Mạng chậm"); không dùng khối `animate-pulse`. Ảnh dùng `FadeImage` (`fallbackSrc`, `label`: lỗi thì hiện biểu tượng + tên ảnh) hoặc `Avatar`; tự viết `<img onError>` thì gọi thêm `checkImage` (`src/lib/image.ts`) trong `useEffect`, vì ảnh lỗi lúc tải trang không chạy `onError`.
14. Sửa code cũ: thay đổi nhỏ nhất đủ dùng; giữ phong cách của file đang sửa (có thư mục dùng dấu chấm phẩy, có thư mục không); không định dạng lại hay đổi tên ngoài phạm vi việc; không xóa chú thích có mã FLAW. Đổi hành vi thì ghi mã vào chú thích (`// U-07: …`).
15. Ghi dữ liệu chỉ đi qua `src/server/bridge/actions.ts` (lớp Server Action dùng FormData `src/server/actions/*` của giai đoạn 1 đã xóa, D-01).
16. Dữ liệu mock dùng tên tự đặt; email của bộ lớn dùng tên miền `.test`. Không đưa dữ liệu người thật hay khóa thật vào repo.
17. Không tạo tài liệu rời mới: ghi vào đúng file của bộ tài liệu (bảng đầu file). `CLAUDE.md` được nạp vào mọi phiên nên chỉ ghi điều cần dùng mọi lúc và giữ dưới 40.000 ký tự; phần chi tiết đưa vào `docs/`.
18. File dùng xuống dòng LF; `*.sh` bắt buộc LF (`.gitattributes`). Cảnh báo T-SQL của IDE trên file `.sql` là nhiễu (code là PostgreSQL), bỏ qua.

**Sau khi sửa**
19. Thêm test: luật database mới có ít nhất 1 ca thành công và 1 ca bị chặn đúng SQLSTATE (`supabase/tests/local/20_tests.sql`); hàm đọc / ghi mới của lớp nối có kịch bản trong `tests/backend/flows.test.ts`.
20. Chạy `npm run typecheck` và `npm run build`. Đổi database hay lớp nối thì chạy thêm `test:db` và `test:backend` (đụng tới tìm kiếm / hiệu năng thì dùng `SEED=large`). Đổi `src/api/mock/seed.ts` hoặc `scripts/generate-seed.ts` thì chạy `npm run seed:gen` rồi `seed:check`.
21. Cập nhật tài liệu: luật (`docs/NGHIEP-VU.md`), luồng (`docs/LUONG-CHUC-NANG.md`), trạng thái (`docs/TRANG-THAI.md` mục 20, 21), số liệu kiểm thử (`docs/MOI-TRUONG.md` mục 5); quy tắc chung mới thì thêm vào `CLAUDE.md`.

## 3. Git và Pull Request

Nguồn: `HUONG-DAN-GITHUB.md`, file này **chỉ có trên nhánh `main`** (đọc bằng `git show main:HUONG-DAN-GITHUB.md`).

- **Nhánh:** `main` (bản demo / nộp bài; chỉ nhận PR từ `develop` khi cả nhóm đồng ý) ← `develop` (code chung) ← nhánh việc `feature/…`, `fix/…`, `docs/…` (chữ thường, không dấu, nối bằng gạch ngang). Mỗi nhánh một việc, không để quá 1 tuần, gộp xong thì xóa.
- **Không** push thẳng vào `main` hay `develop`. Luôn `git checkout develop && git pull` trước khi tạo nhánh mới. PR nhắm vào `develop`; người mở PR không tự merge PR của mình.
- **Commit** nhỏ, thường xuyên, bắt đầu bằng `feat:`, `fix:`, `style:`, `docs:` hoặc `refactor:`, có thể ghi phạm vi `(api)`, `(web)`, `(db)`.
- **Trước khi mở PR:** `npm run build` (và quy tắc 20 ở mục 2). PR sửa giao diện kèm ảnh chụp.
- **Không commit** `node_modules/`, `.next/`, `certificates/`, `.env.local`, mật khẩu, khóa bí mật. Chỉ commit `.env.example` với **giá trị để trống**.
- **Người duyệt theo phần:** giao diện chung (`src/components/ui/`, `src/app/globals.css`) → người phụ trách UI (tên trong `HUONG-DAN-GITHUB.md`); các trang và `src/features/` → nhóm frontend; backend, database → nhóm backend; phân quyền (`src/constants/roles.ts`, `src/proxy.ts`) → trưởng nhóm.
- **Nhánh `UITConnect.v2`** (backend giai đoạn 1 kèm trang thô): không merge thẳng vào `develop`; chỉ mang từng phần backend sang và giữ tên hàm, kiểu trả về của `src/api/*.ts`. Thống nhất với frontend trước khi đổi tên route hay tên trạng thái.
- **Claude Code:** chỉ commit / push khi được yêu cầu; không push vào `main` / `develop`, không merge PR; đang ở `main` / `develop` thì tạo nhánh trước khi commit.

## 4. Môi trường và Supabase

| Biến | Phía | Ghi chú |
|---|---|---|
| `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | client + server | Có cả hai → chế độ Supabase; để trống → dữ liệu mẫu |
| `NEXT_PUBLIC_SITE_URL` | server | Ghép link trong email (`/auth/confirm`). Local: `https://localhost:3000`, **không có `/` ở cuối** (code ghép `${URL}/auth/confirm`) |
| `SUPABASE_SECRET_KEY` | chỉ server | Bỏ qua RLS, dành cho `src/lib/supabase/admin.ts` (hiện chỉ bộ gửi email kết nối dùng, C-06). **Không bao giờ** có tiền tố `NEXT_PUBLIC_` |
| `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASS`, `SMTP_SECURE`, `MAIL_FROM` | chỉ server | Email kết nối (C-06, `src/lib/mail/`). Local: Mailpit `127.0.0.1:54325`. Để trống thì email giữ "Chờ gửi" |
| `AI_BASE_URL`, `AI_API_KEY`, `AI_MODEL`, `AI_TIMEOUT_MS` | chỉ server | UCAI (mục 18.3): trống = tóm tắt trích câu; không khóa = mô hình tự chạy (Ollama) |
| `PGURL`, `POSTGREST_BIN`, `TEST_JWT_SECRET`, `SEED`, `PSQL_DOCKER`, `POSTGREST_DOCKER`, `POSTGREST_DB_HOST`, `REUSE_DB` | khi test | Mục 5 |

- Giá trị thật chỉ ghi vào `.env.local` (thư mục gốc repo, cạnh `package.json`, đã bỏ qua khi commit); sửa xong thì khởi động lại `npm run dev`. `.env.example` chỉ có tên biến, **giá trị để trống**.
- **Supabase local:** mở Docker Desktop, đợi **Engine running** → `npm install` → `npx supabase start` → `npx supabase status` lấy `API URL` (`http://127.0.0.1:54321`), `Publishable key`, `Secret key` điền vào `.env.local`. Studio: `http://127.0.0.1:54323`. Chạy migration mới: `npx supabase migration up --local`; chạy lại từ đầu kèm seed: `npx supabase db reset` hoặc `npm run mock:*`.
- **Project thật:** `npx supabase link` → `npx supabase db push` → **sau đó** mới bật hook `public.custom_access_token_hook` → cấu hình Auth → cuối cùng mới điền URL + key vào `.env.local`. **Không** nạp `supabase/seed/*` (mật khẩu chung `12345678`), **không** chạy `supabase db reset --linked`. Ngày 08/12/2026 project thật chưa chạy migration nào.
- Chi tiết (máy yếu, mixed content, Dashboard, mẫu email): `docs/MOI-TRUONG.md` mục 4.

## 5. Kiểm thử

- Mọi thay đổi: `npm run typecheck`, `npm run build`. Đổi database hay lớp nối thì thêm `npm run test:db` (migration, trigger, RLS, RPC, hook; cần PostgreSQL 15+ và `PGURL`) và `npm run test:backend` (kịch bản end-to-end theo FLOW qua PostgREST 12 với RLS thật, đúng đường frontend gọi). Đổi UCAI (`src/lib/ucai/`, `/api/ai/summarize`) thì chạy `npm run test:ucai`.
- `SEED=none|demo|small|large` nạp bộ mock trước khi test; `REUSE_DB=1` dùng lại database của lần chạy trước.
- Database test tạo mới mỗi lần với file giả lập `supabase/tests/local/00_supabase_stub.sql`: **không chạy file này trên Supabase thật**. Stub không có Auth / Storage / Realtime thật nên migration mới phải thử thêm trên Supabase local.
- Chạy trên Windows bằng Docker (container `uitc-pg`), kết quả gần nhất, tài khoản thử, cách viết test SQL: `docs/MOI-TRUONG.md` mục 5.

## 6. Dữ liệu mock

- Ba bộ cho Supabase **local**: `demo` (dữ liệu giả của frontend), `small` (~5 tháng; mặc định của `db reset`), `large` (~3 năm, ~56.000 bài). `npm run mock:small | mock:large | mock:demo` **xóa toàn bộ database local** rồi nạp bộ tương ứng; `npm run mock:status` cho biết đang có bộ nào. Mật khẩu chung `12345678`.
- Không nạp lên project thật. Chưa điền biến Supabase thì web dùng dữ liệu giả `src/api/mock`, không dùng các bộ này.
- `supabase/seed/01_demo.sql` sinh từ `src/api/mock/seed.ts` bằng `npm run seed:gen` (kiểm tra bằng `npm run seed:check`), không sửa tay. Seed ghi khi tắt trigger nên tự ghi dữ liệu dẫn xuất (quy tắc 7).
- **Tài khoản 4 actor** (mật khẩu `12345678`): SV `24521981@gm.uit.edu.vn`, DN `contact@tma.vn`, GV `hoangltb@uit.edu.vn` (cả ba bộ); admin `quantri@uit-connect.test` (chỉ small / large; dữ liệu giả của frontend: `admin@uit.edu.vn`).
- Tài khoản khác, SQL tìm tài khoản theo tình huống, bộ quy mô khác: `docs/MOI-TRUONG.md` mục 6.

---

# B. KIẾN TRÚC

## 7. Kiến trúc và lớp nối

```
Component ──► src/api/*.ts ──(chưa cấu hình Supabase)──► src/api/mock (localStorage)
                   │
                   ├─đọc─► call(fn, ...args) ─► POST /api/bridge ─► src/server/bridge/reads.ts
                   │                              ─► src/lib/queries/* ─► src/lib/mappers/* ─► kiểu của src/types
                   ├─ghi─► src/server/bridge/actions.ts ('use server') ─► Zod ─► src/lib/services/* ─► bảng / RPC (trigger + RLS)
                   └─tệp─► src/api/backend/upload.ts ─► Supabase Storage ─► recordAttachmentAction ─► bảng "Attachment"
Thông báo mới: Supabase Realtime ─► src/components/shared/providers/realtime-notifications.tsx
```

| Thư mục / file | Trách nhiệm | Không được |
|---|---|---|
| `supabase/migrations/` | Schema, trigger, RLS, RPC, cron, danh mục | Sửa file đã chạy (thêm file mới) |
| `src/api/*.ts` | Hợp đồng của frontend: tên + kiểu trả về cố định, rẽ nhánh theo `BACKEND` | Đổi tên / kiểu; bỏ nhánh dữ liệu mẫu |
| `src/api/backend/` | `config.ts` (`BACKEND`), `client.ts` (`call`), `upload.ts` (`attachToPost`) | |
| `src/api/mock/` | `db.ts` (dữ liệu mẫu; ở chế độ Supabase là bộ nhớ đệm), `seed.ts` (nguồn của bộ demo) | |
| `src/app/api/bridge/route.ts` | Nhận lời gọi đọc | Gọi hàm không có trong `reads` |
| `src/server/bridge/` | `reads.ts` (đọc), `actions.ts` (ghi), `context.ts` (`Viewer`, `getViewer`, `requireUser`), `types.ts` (`BridgeResult`, `FIELD_ALIAS`) | |
| `src/lib/supabase/server.ts` | Client phía server mang phiên người dùng (cookie) | Import vào Client Component |
| `src/lib/supabase/client.ts` | Client trình duyệt, **chỉ** tải tệp lên Storage và nghe Realtime | Đọc / ghi bảng |
| `src/lib/supabase/admin.ts` | Client secret key, bỏ qua RLS; chỉ dùng ở `src/lib/mail/connection-mail.ts` (C-06) và khi admin khóa tài khoản để chặn phiên Auth (`adminUpdateAccountAction`, L-13) | Dùng khi chưa kiểm tra quyền admin, ngoài job có `CRON_SECRET` và ngoài bộ gửi email kết nối |
| `src/lib/mail/` | Gửi email của thao tác kết nối qua SMTP (nodemailer); email đọc bằng phiên người gửi trước khi dùng secret key | Trả địa chỉ email về trình duyệt; ném lỗi làm hỏng thao tác chính |
| `src/lib/supabase/proxy.ts` | Làm mới phiên Supabase mỗi request | Chặn route (việc của `src/proxy.ts` + `src/constants/roles.ts`) |
| `src/lib/queries/*` | Hàm đọc; lỗi thì `throw error` | Ghi dữ liệu |
| `src/lib/services/*` | Hàm ghi; trả `ActionState`, không ném lỗi | `redirect`, `revalidatePath` |
| `src/lib/validation/*` | Zod schema | Gọi database |
| `src/lib/mappers/*` | Hàm thuần đổi dòng database → kiểu frontend | |
| `src/lib/auth/session.ts` | `getCurrentProfile`, `getServerSession`, `requireRole`, `isStaff` | |
| `src/lib/errors.ts` | `mapDbError`, `UNIQUE_MESSAGES`, `CHECK_MESSAGES` | Trả lỗi gốc cho người dùng |
| `src/lib/time.ts` | Ngày giờ theo giờ Việt Nam | |
| `src/types/database.ts` | Kiểu sinh bởi `npx supabase gen types --lang=typescript --local > src/types/database.ts` | Sửa tay khác kết quả sinh |
| `src/types/backend.ts` | `Tables<>`, `Views<>`, `Enums<>`, `ActionState` | Gộp với `src/types/index.ts` của frontend (`Role` frontend không có `admin`) |

**Quy tắc của lớp nối**
- **Đọc:** `call(fn, ...args)` → `/api/bridge` → `reads[fn](viewer, ...args)`. `Viewer` = `{ db: client mang phiên, user }`, `user = null` với khách và tài khoản bị khóa. Đọc bằng `src/lib/queries/frontend.ts`, đổi kiểu bằng `src/lib/mappers/*`. Đọc qua route handler (không qua Server Action) để chạy song song.
- **Ghi:** mỗi action bọc trong `run()` → `requireUser(v, ...vai_trò)` → Zod → service → `BridgeResult` (`{ ok: true, data } | { ok: false, error, field }`), không ném lỗi ra trình duyệt. `src/api` đổi lỗi thành `ApiError` (câu tiếng Việt, `field` theo tên ô của form qua `FIELD_ALIAS`).
- **Lý do trong popup** là NHÃN (`CONNECTION_REJECT_REASONS`…) → tra `ReasonOption` cùng nhãn; không khớp thì dùng lựa chọn "khác" và ghép nhãn vào ghi chú. Hình thức hợp tác: nhãn ↔ enum qua `COLLABORATION_TYPE_LABEL`.
- **Tệp:** trình duyệt tải lên `{id bài | id kết nối}/{uuid}-{tên tệp}` rồi gọi `recordAttachmentAction`. Tạo bài và đính kèm là một thao tác (`attachToPost`): tệp lỗi thì gỡ bài vừa tạo (S-04).
- **Bộ nhớ đệm:** ở chế độ Supabase, các mảng của MockDB (`src/api/mock/db.ts`: `prime`, `evict`, `invalidate`) chỉ là bộ nhớ đệm để các hàm đọc đồng bộ (`getStudentSync`…) chạy; thiếu bản ghi thì `ensure()` tải gộp ở nền. `version` đổi khi bộ nhớ đổi (component vẽ lại); `dataVersion` đổi khi dữ liệu trên server đổi (`useApi` đọc lại). Ghi xong: `refresh()` = tải lại dữ liệu của tôi (`bootstrap`) + `invalidate()`. Lý do có bộ nhớ đệm: frontend đọc dữ liệu **đồng bộ** ở nhiều chỗ (`read()` trong component, `getProblemState`, `connectionStats`), nên không thể chỉ thay thân các hàm `src/api`.
- **Phiên:** chế độ Supabase lấy vai trò từ claim `user_role` của JWT (Custom Access Token Hook); `src/proxy.ts` đọc claim (thiếu thì đọc `Profile`); layout lấy phiên từ server (`getServerSession`). Admin có vai trò riêng ở frontend (L-13): trang chủ `/admin`, quyền duyệt bài như GV. Tài khoản Google / Apple chưa hoàn tất đăng ký (claim `signup_pending`) bị `src/proxy.ts` đưa về `/register/complete`; `getViewer` coi như khách (L-14). Chế độ dữ liệu mẫu dùng cookie phiên giả. Mọi tab dùng chung cookie phiên: tab nhớ phiên lúc tải trang và đối chiếu với phiên hiện tại (`src/lib/session-sync.ts`, `SessionWatcher`), khác thì bắt tải lại trang (S-07).
- **Phân trang:** `searchProblems` / `searchProducts` tối đa 60 dòng / trang ở server; `PAGE_SIZE` = 12 cho các query cũ.
- **Thêm chức năng:** thêm hàm vào `reads` (đọc) hoặc `actions` (ghi), thêm nhánh `if (BACKEND)` trong `src/api/*.ts`, giữ nhánh dữ liệu mẫu chạy được, thêm kịch bản end-to-end.
- Hàm trong `queries` và `services` **nhận client `db: DB` làm tham số đầu**, không tự tạo client (để test truyền client của từng tài khoản). Id người gọi, nếu có, chỉ dùng để lọc; quyền thật kiểm tra bằng `auth.uid()` trong database.

## 8. Đặt tên

**Database**

| Đối tượng | Quy tắc | Ví dụ |
|---|---|---|
| Bảng | PascalCase, số ít, luôn đặt trong `"…"` khi viết SQL | `"ConnectionRequest"`, `"TeamMember"` |
| Cột | snake_case; ngày (`date`) hậu tố `_on`; thời điểm (`timestamptz`) `_at`; tiền `_vnd`; tham chiếu `<đối tượng>_id` | `deadline_on`, `expires_at`, `funding_amount_vnd`, `team_id` |
| Enum | Kiểu PascalCase, giá trị snake_case | `"ConnectionStatus"`: `pending`, `in_progress` |
| Ràng buộc / index | `pk_`, `fk_`, `uq_`, `ck_` + tên bảng viết tắt; index `ix_` / `uq_` | `uq_cr_one_active_per_problem`, `ix_post_catalog` |
| Hàm nội bộ | Schema `app` (client không gọi) | `app.is_team_leader()` |
| Hàm trigger / trigger | `app.tg_<bảng>_<việc>` / `trg_<bảng>_<việc>` | `app.tg_cr_before_insert` / `trg_cr_before_insert` |
| RPC cho client | Schema `public`, snake_case, động từ đứng trước; tham số `p_`, payload jsonb tên `p`; biến PL/pgSQL `v_` | `join_team_by_code(p_code)`, `v_uid` |
| View | PascalCase, `security_invoker = true` | `"ConnectionDashboard"`, `"ModerationQueue"` |
| Khóa `SystemSetting`, `ReasonOption.code` | snake_case, đơn vị ở hậu tố | `review_sla_days`, `resource_mismatch` |
| `Tag.slug` | Chữ thường không dấu, nối gạch ngang | `tri-tue-nhan-tao` |
| Kiểu thông báo | `<nhóm>_<sự kiện>` | `connection_accepted`, `review_rejected` |
| Bucket / đường dẫn tệp | Bucket kebab-case; tệp `{post_id hoặc connection_id}/{uuid}-{tên đã làm sạch}` (`sanitizeFileName()`) | `post-attachments` |
| Mã tự sinh | `post_code` = `P` + 6 số; `join_code` = `UIT-` + 8 ký tự | `P000012`, `UIT-3F9A1B2C` |
| Migration | `YYYYMMDDHHMMSS_mo_ta.sql`, chạy theo thứ tự tên | `20261208000003_post_owner_search.sql` |

**TypeScript**

| Đối tượng | Quy tắc | Ví dụ |
|---|---|---|
| File | Chữ thường, theo miền nghiệp vụ | `services/connections.ts`, `queries/teams.ts` |
| Server Action | `<động từ><Danh từ>Action` | `createProblemAction`, `approveProposalAction` |
| Service (ghi) / Query (đọc) | Service `<động từ><Danh từ>`; query `get…` (1 bản ghi), `list…` (danh sách), `search…` (lọc + phân trang), `count…` | `withdrawConnection`; `getProblem`, `searchPortfolio` |
| Zod schema | `<danhTừ>Schema` | `problemSchema`, `createConnectionSchema` |
| Hằng số / nhãn enum | UPPER_SNAKE_CASE; nhãn `<ENUM>_LABEL: Record<Enum, string>` | `CONNECTION_BUCKET`, `CONNECTION_STATUS_LABEL` |
| Kiểu database | Lấy từ `@/types/backend` | `Tables<'Post'>`, `Enums<'UserRole'>` |

**Khóa đầu vào của Zod schema** (lớp nối dựng object với các khóa này): dữ liệu ánh xạ thẳng vào bảng (bài đăng, hồ sơ, DN, nhóm) dùng **tên cột snake_case** (`title`, `team_id`, `tag_ids`); thao tác (kết nối, duyệt bài, tham chiếu) dùng **camelCase** (`problemId`, `ttlDays`, `reasonOptionId`); object lồng nhau là object lồng (`extra.background`).

## 9. Mẫu code và xử lý lỗi

**Action ghi của lớp nối** (`src/server/bridge/actions.ts`):

```ts
export async function createProblemAction(input: ProblemIn): Promise<BridgeResult<string>> {
  return run(async (v) => {
    requireUser(v, 'company')                                        // 1. đăng nhập + vai trò (chỉ để báo lỗi sớm)
    const parsed = problemSchema.safeParse(problemPayload(input))    // 2. Zod
    if (!parsed.success) return zodFail(parsed.error)
    const res = await posts.createProblem(v.db, parsed.data)         // 3. service, client mang phiên người dùng
    if (res?.ok) done('/manage/company-posts')                       // 4. revalidatePath theo route frontend
    return fromState(res, res?.id ?? '')
  })
}
```

- `run()` bắt `BridgeError` (câu cho người dùng + `field`), lỗi có `code` (đổi bằng `mapDbError`), còn lại ghi log và trả "Có lỗi xảy ra, vui lòng thử lại".
- `ActionState = { ok?, message?, error?, fieldErrors?, id? } | null` là kết quả chung của service.
- Route frontend dùng khi làm mới / chuyển trang: đăng bài SV / DN → `/manage/student-posts` / `/manage/company-posts`; sửa bài → `/products/<id>` / `/problems/<id>`; kết nối → `/connections` (chi tiết `/connections?open=<id>`); duyệt bài → `/review`; nhóm → `/groups`, `/groups/<id>`; hồ sơ → `/settings/student`, `/settings/company`; đăng nhập → `next` (đường dẫn nội bộ) hoặc `ROLE_HOME` (SV `/problems`, DN `/products`, GV và admin `/review`); đăng xuất → `/`.

**Service (ghi)**
- Ghi thẳng vào bảng bằng quyền người dùng; trigger + RLS kiểm tra. Chỉ viết RPC khi cần: (a) ghi nhiều bảng trong một giao dịch, (b) đọc / ghi cột bí mật, (c) chạy ở chế độ hệ thống.
- UPDATE / DELETE luôn kèm `.select('id')`: RLS lọc mất dòng thì không báo lỗi, nên **0 dòng = không có quyền** → trả câu lỗi cụ thể.
- INSERT vào bảng có policy SELECT tra lại chính bảng đó (`ConnectionRequest`): sinh id trước bằng `crypto.randomUUID()`, không `.select()` sau INSERT.
- Ghi nhiều bảng: gọi RPC `SECURITY INVOKER` (`create_portfolio_item`, `create_business_problem`, `update_post`); payload jsonb có khóa = tên cột, đã bỏ `undefined`.
- Thành công một phần (vd đã gửi yêu cầu nhưng lưu liên kết đề xuất lỗi): trả `{ ok: true, id, error }`.
- Ghi dòng `Attachment` lỗi thì xóa tệp vừa tải lên Storage (không để tệp mồ côi).

**Query (đọc)**
- Lỗi thì `throw error`.
- Danh mục công khai chỉ lấy bài `review_status = 'approved'`, `hidden_at is null`, `deleted_at is null`, sắp theo `published_at` giảm dần.
- Bảng con nối bằng khóa ghép (`PortfolioItem`, `BusinessProblem`) bị PostgREST trả dạng mảng → lấy phần tử đầu bằng `one()`.
- Khi người xem là khách, chỉ chọn các cột đã cấp cho `anon` (PostgREST báo lỗi nếu chọn cột không được cấp).

**Xử lý lỗi** (`src/lib/errors.ts`)

| SQLSTATE | Dùng khi | Người dùng thấy |
|---|---|---|
| `23514` check_violation | Vi phạm luật dữ liệu / nghiệp vụ (trigger) hoặc CHECK | Câu của trigger; CHECK quen thuộc (`ck_cr_message`, `ck_cr_reason`, `ck_review_reject`…) tra `CHECK_MESSAGES` |
| `42501` insufficient_privilege | Sai quyền (trigger / RPC) hoặc RLS | Câu của trigger; RLS → "Bạn không có quyền thực hiện thao tác này" |
| `23505` unique_violation | UNIQUE | Tra `UNIQUE_MESSAGES` theo tên ràng buộc (vd `uq_cr_one_active_per_problem` → "Bài toán đã có kết nối đang thực hiện") |
| `23503` / `23502` | Khóa ngoại / thiếu giá trị bắt buộc | Câu chung |
| `P0001` / `P0002` | Lỗi nghiệp vụ / không tìm thấy trong hàm | Câu của hàm |

- `mapDbError()` nhận ra câu "của mình" nhờ dấu tiếng Việt; câu không dấu bị thay bằng câu chung. Vì vậy mọi `raise exception` viết tiếng Việt có dấu.
- Thêm ràng buộc UNIQUE / CHECK mà người dùng có thể gặp → thêm câu giải thích vào `UNIQUE_MESSAGES` / `CHECK_MESSAGES`.
- Lỗi Zod: lớp nối dùng `zodFail()` (lỗi đầu tiên + `field` theo `FIELD_ALIAS`).
- Đăng nhập sai luôn báo "Email hoặc mật khẩu không đúng" (trừ chưa xác nhận email / tài khoản bị khóa).

## 10. Bảo mật

1. Mã chỉ chạy ở server phải `import 'server-only'` (`src/lib/supabase/server.ts`, `admin.ts`, `src/lib/auth/session.ts`, `src/server/bridge/context.ts`, `reads.ts`).
2. Xác thực phía server bằng `supabase.auth.getClaims()` hoặc `getUser()`; **không** dùng `getSession()`. Không dùng `user_metadata` để phân quyền (người dùng tự sửa được).
3. `SUPABASE_SECRET_KEY` không có tiền tố `NEXT_PUBLIC_`, không dùng trong Client Component.
4. Chuyển hướng theo tham số `next` chỉ qua `safeInternalPath` (`src/lib/utils.ts`): so origin sau khi chuẩn hóa URL, chặn được `//evil.com`, `/\evil.com`, `/%09/evil.com` (S-02).
5. Quên mật khẩu luôn trả cùng một câu (không lộ email nào đã đăng ký); đăng nhập sai báo một câu chung (L-23).
6. Tìm kiếm bằng `LIKE` phải thoát `\`, `%`, `_`.
7. Cột bí mật bị thu quyền đọc (`StudentTeam.join_code`; với khách: `student_code`, `contact_email`, `phone`, `storage_path`, `external_url`…), chỉ đọc qua RPC có kiểm tra quyền.
8. Không trả lỗi gốc của Postgres / PostgREST cho người dùng.
9. Không commit `.env.local`; `.env.example` chỉ có tên biến, giá trị để trống.
10. Server Action có chặn CSRF của Next.js (đã thử trên Supabase local).

## 11. Migration

| File | Nội dung |
|---|---|
| `20261130000001_schema_v1_1_tables.sql` | `schema_tables.sql` v1.1 của nhóm, **chép nguyên văn** (25 bảng, danh mục, `SystemSetting`) |
| `20261130000002_schema_v1_1_logic.sql` | `schema_logic.sql` v1.1 của nhóm, **chép nguyên văn** (hàm tiện ích, trigger, RPC nhóm, pg_cron, GRANT, RLS) |
| `20261130000003_app_support.sql` | View `ModerationQueue`, `ConnectionDashboard`, `FieldInterest`; 2 bucket private + policy; `search_students`; `create_portfolio_item`, `create_business_problem`, `update_post` (SECURITY INVOKER) |
| `20261130000004_fix_cr_receiver_null.sql` | Sửa lỗi NULL trong `app.tg_cr_before_update` (mọi thành viên nhóm chấp nhận / hủy được kết nối nhóm) |
| `20261207000001_enum_values.sql` | Giá trị enum mới: `pending_review` → `pending`, `team` → `group` (nhóm thông báo), giai đoạn kết nối, loại thông báo mới, trạng thái báo cáo spam |
| `20261207000002_notification_links.sql` | Đường dẫn thông báo theo route frontend, thông báo cả nhóm, Realtime |
| `20261207000003_access_control.sql` | Custom Access Token Hook, quyền đọc của khách theo cột, tệp công khai, sửa policy luôn đúng, tìm sinh viên, bucket ảnh đại diện |
| `20261207000004_post_lifecycle.sql` | Giờ Việt Nam, trạng thái bài, sửa bài đã duyệt, gỡ duyệt / duyệt lại, xóa bài chờ duyệt, quyền trưởng nhóm với sản phẩm, bỏ ràng buộc GVHD |
| `20261207000005_connections.sql` | 3 giai đoạn kết nối, mốc 25/50/75/100, chấm sao bắt buộc, sửa yêu cầu, kết nối tới sản phẩm, biên bản khi hủy |
| `20261207000006_spam_scan.sql` | Quét yêu cầu kết nối có dấu hiệu spam, bỏ `max_pending_applications` |
| `20261207000007_profiles_teams.sql` | Hồ sơ sinh viên (kỹ năng / kinh nghiệm / thành tích), khách xem thành tích, rời nhóm khi còn một mình |
| `20261207000008_frontend_bridge.sql` | Chỉnh nhỏ để nối giao diện (kết quả nổi bật dạng chữ tự do, …) |
| `20261208000001_notification_post_links.sql` | U-02: thông báo kết quả duyệt mở trang chi tiết bài |
| `20261208000002_individual_items.sql` | U-03: sản phẩm cá nhân, kết nối DN → sản phẩm cá nhân |
| `20261208000003_post_owner_search.sql` | U-07: tìm theo tên DN / nhóm / sinh viên (`Post.search_owner` gộp vào `search_tsv`) |
| `20261208000004_catalog_read_performance.sql` | S-06: tách policy ghi `FOR ALL` của `PostTag`, `PostContentItem`, `ItemMember`, `CompanyTag` thành INSERT / UPDATE / DELETE; index `ix_post_catalog_time`, `ix_post_catalog_views` |
| `20261208000005_review_queue_performance.sql` | S-08: index `ix_post_recent_update` cho danh sách bài đã chốt của trang Duyệt bài; `review_read` tính `is_staff()` một lần cho cả truy vấn |
| `20261210000001_connection_mail.sql` | UC1–UC3 (C-05, C-06): bảng `ConnectionMail` (email kèm thao tác kết nối), `ConnectionRequest.team_info`, lời mời của DN gắn bài toán + sản phẩm, `discard_connection_request` |
| `20261210000002_signup_major_oauth.sql` | L-08: họ tên người đại diện DN; L-09: bảng `Major` (ngành → khoa), `Profile.major`; L-14: Google / Apple, `Profile.signup_pending`, RPC `complete_signup`, claim `signup_pending` |
| `20261210000003_admin_accounts.sql` | L-13: RPC `admin_list_accounts`, `admin_update_account` (khóa / mở khóa, đổi vai trò, sửa MSSV); `is_staff()`, `is_admin()` đòi tài khoản đang hoạt động |
| `20261210000004_post_required_attachments.sql` | L-28: mỗi lần gửi duyệt kiểm tra đủ lĩnh vực, công nghệ / kỹ năng, kết quả nổi bật (sản phẩm), quyền lợi + kết quả mong đợi (bài toán); L-11: tệp bài đăng JPG, PNG, PDF ≤ 10 MB (`post_attachment_allowed_mime`) |
| `20261210000005_drop_item_member.sql` | D-09: xóa bảng `ItemMember` (không còn dùng từ L-18) |
| `20261211000001_platform_scale.sql` | U-41: mức dữ liệu của nền tảng theo số dòng `Post` (`SystemSetting.home_few_posts` = 20), RPC `platform_scale`, `home_overview` (số liệu trang chủ cho cả khách) |
| `20261211000002_field_catalog.sql` | U-83: thêm 12 lĩnh vực (`Tag`) |
| `20261211000003_field_catalog_v2.sql` | U-86: 12 lĩnh vực (đổi tên, thêm, tắt lĩnh vực cũ) |

1. Chạy theo thứ tự tên file trên database **trống**; mỗi file là một giao dịch.
2. `0001`, `0002` là bản chép nguyên văn của nhóm: **không sửa**. Sửa lỗi bằng migration mới thay thế hàm, ghi rõ lỗi, mã FLAW và cách sửa ở đầu file. `supabase/migrations/` là nguồn duy nhất của schema; file gốc ngoài repo không chạy lên database nữa.
3. Migration đã chạy trên project thật thì **không sửa file đó nữa**, sửa bằng migration mới. Không reset database có dữ liệu thật. File chưa chạy trên project thật vẫn nên tránh sửa: ai đã chạy local phải `npx supabase db reset` lại.
4. Viết idempotent khi có thể: `create or replace`, `if not exists`, `on conflict do nothing`, `drop constraint if exists`.
5. RPC mới: `revoke all … from public`, rồi `grant execute … to authenticated` (thêm `anon` nếu công khai). Hàm `SECURITY DEFINER` luôn `set search_path = public` và gọi hàm khác bằng tên đầy đủ `app.*`.
6. Bảng mới: `enable row level security`, viết policy rõ cho từng thao tác. View mới: `with (security_invoker = true)`, thu quyền của `anon`, GRANT cho `authenticated`.
7. Migration phụ trợ không thêm luật nghiệp vụ; hàm ghi nhiều bảng dùng `SECURITY INVOKER`.
8. Đổi dữ liệu cũ mà không muốn sinh thông báo / đổi `updated_at`: `alter table … disable trigger user` rồi bật lại trong cùng migration (vd `20261207000005`).
9. Sau khi đổi schema: sinh lại `src/types/database.ts`, sửa Zod nếu đổi CHECK, thêm câu lỗi cho ràng buộc mới, cập nhật `docs/NGHIEP-VU.md`.
10. Thử migration trên Supabase local (`npx supabase migration up --local` hoặc `npx supabase db reset`) trước khi `db push`, vì stub của `test:db` không có Auth / Storage / Realtime thật.

---

# TÓM TẮT PHẦN C–E (chi tiết ở `docs/`)

## Luật nghiệp vụ cốt lõi

Bản đầy đủ, kèm nơi kiểm tra từng luật: `docs/NGHIEP-VU.md` mục 12–18; đổi luật cốt lõi thì sửa cả hai nơi. Database là chốt chặn (quy tắc 5).

- **Vai trò:** `student`, `company` tự đăng ký (email + mật khẩu, hoặc Google / Apple rồi hoàn tất đăng ký ở `/register/complete`); `lecturer`, `admin` do admin nâng quyền ở trang Quản trị `/admin` (admin đầu tiên tạo bằng SQL). Admin là vai trò cao nhất: duyệt bài như GV, thêm quản trị tài khoản (khóa / mở khóa, đổi vai trò, sửa MSSV). Vai trò nằm trong claim `user_role` của JWT (Custom Access Token Hook); database luôn kiểm tra theo `Profile`. Khách chỉ đọc (bài đã duyệt; hồ sơ, nhóm theo cột), không ghi được gì; giao diện bắt khách đăng nhập mới xem chi tiết bài (U-42, chỉ chặn ở giao diện).
- **Chế độ hệ thống:** `app.is_system()` = `auth.uid() is null` hoặc cờ phiên `app.sys = '1'`; hàm `SECURITY DEFINER` cần ghi cột bị khóa thì bọc `app.sys_on()` / `app.sys_off(v_prev)`. Chỉ hệ thống ghi: `Post.review_status`, `published_at`, `view_count`, `post_code`, `created_by`, `post_type`, `search_owner`; `BusinessProblem.solve_status`; mốc thời gian của `ConnectionRequest`; mọi trạng thái `expired`.
- **Người quản lý bài** (`app.owns_post`): bài toán → người đăng; sản phẩm của nhóm → trưởng nhóm **hiện tại**; sản phẩm cá nhân (`team_id` null) → người đăng. "Trưởng nhóm" luôn tính tại thời điểm thao tác.
- **Bài đăng:** tạo bài sinh lượt duyệt `pending` (hạn `review_sla_days`) → GV / admin `approved` hoặc `rejected` (bắt buộc lý do + ghi chú); quá hạn → `expired` (frontend hiện "Bị từ chối"). Sửa bài đã duyệt / đang ẩn → lượt mới `pending`. Ẩn (`hidden_at`) và xóa mềm (`deleted_at`) độc lập với duyệt; bài chờ duyệt chưa có kết nối thì xóa hẳn (`delete_pending_post`). Danh mục công khai: `approved`, không ẩn, không xóa.
- **Kết nối:** `pending` → bên nhận chấp nhận → `in_progress` (giai đoạn `proposal_review` → DN phê duyệt → `execution`: phía SV báo lần lượt 4 mốc 25/50/75/100 → `closing`) → DN gọi `complete_connection` (bắt buộc 1–5 sao) → `completed`. Kết thúc khác: `rejected`, `withdrawn` (bên gửi rút), `expired` (cron), `cancelled` (bắt buộc lý do + biên bản `termination_agreement`). Trạng thái cuối không đổi được; không gia hạn kết nối.
- **Chiều kết nối:** SV gửi = `team_to_company`, DN gửi = `company_to_team`. Kết nối theo sản phẩm: `problem_id` null, `item_id` có, `company_id` bắt buộc, chỉ DN gửi. Giao diện DN mời chủ sản phẩm vào một bài toán của mình (`problem_id` + `item_id`, C-05). Với nhóm, chỉ trưởng nhóm gửi, chấp nhận, hủy và báo mốc.
- **Email kết nối (C-06):** yêu cầu (UC1), lời mời (UC2), đồng ý / từ chối lời mời (UC3) kèm email người dùng viết, lưu ở `ConnectionMail`, server gửi qua SMTP sau thao tác; email lỗi không hủy thao tác, người gửi bấm Gửi lại.
- **Giới hạn:** mỗi bài toán 1 kết nối đang thực hiện; mỗi SV 1 kết nối đang thực hiện; mỗi nhóm / SV 1 yêu cầu đang chờ cho cùng bài toán. Không giới hạn số đề xuất; cron quét spam (≥ `spam_max_requests` yêu cầu trong `spam_window_minutes` phút).
- **Nhóm:** đúng 1 trưởng nhóm đang hoạt động, đổi bằng `transfer_team_leadership`; người cuối cùng rời thì nhóm giải tán; tên nhóm không trùng (không phân biệt hoa thường, có / không dấu).
- **Thông báo** chỉ tạo qua `app.notify()`; `link_path` do `app.notification_link` tính theo route frontend; thông báo mới đẩy qua Realtime.
- **Tệp:** bucket private `post-attachments` (JPG, PNG, PDF ≤ 10 MB, L-11), `connection-attachments` (20 MB; proposal PDF / DOCX / PPTX, C-05), bucket công khai `avatars` (1 MB); tải xuống qua `/attachments/[id]` → RPC `attachment_link` → signed URL 60 giây.
- **Tìm kiếm:** cột `Post.search_tsv` (tiêu đề + tóm tắt + tên chủ bài `search_owner`), khớp theo đầu từ (`prefixTsQuery`, D-03); ô tìm kiếm tự lọc khi ngừng gõ.
- **Lĩnh vực / công nghệ (U-86, `src/constants/options.ts`):** 12 lĩnh vực cố định ở `Tag` (đổi cần migration): Trí tuệ nhân tạo (AI), Dữ liệu & Phân tích, Khoa học máy tính, Phát triển phần mềm, Web / Mobile, An toàn thông tin, Thị giác máy tính, Xử lý ngôn ngữ tự nhiên, Hệ nhúng & IoT, Robotics & Tự động hóa, Điện toán đám mây & DevOps, Blockchain & Fintech. Công nghệ: 7 nhóm gợi ý (`SKILL_GROUPS`), nhãn mới tự tạo (`docs/NGHIEP-VU.md` mục 16).
- **Thời gian:** lưu UTC; "hôm nay" theo giờ VN (`app.today_vn()`, `src/lib/time.ts`); hạn bài toán từ hôm nay trở đi.

## Trước khi sửa lỗi hay làm chức năng

Đọc `docs/TRANG-THAI.md` mục 21 (việc tạm hoãn, lỗi chưa sửa, tồn đọng D-xx) để không làm trùng hay làm ngược quyết định đã chốt; lý do các quyết định ở mục 22.
