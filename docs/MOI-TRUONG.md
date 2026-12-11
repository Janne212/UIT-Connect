# Môi trường, kiểm thử, dữ liệu mock — UIT Connect

> Chi tiết của mục 4–6 trong `CLAUDE.md` (ở đó có bản tóm tắt và bảng biến môi trường): cài Supabase local, cấu hình project thật, chạy kiểm thử, kết quả gần nhất, tài khoản thử, dữ liệu mock.
> Số mục đánh liên tục trong bộ tài liệu: 1–11 `CLAUDE.md`, 12–18 `docs/NGHIEP-VU.md`, 19 `docs/LUONG-CHUC-NANG.md`, 20–23 `docs/TRANG-THAI.md` (tra mã C/B/L/T/S/U/Q/D).

## 4. Môi trường và Supabase

Bảng biến môi trường và nơi ghi giá trị thật: `CLAUDE.md` mục 4.

**Supabase local**
1. Mở Docker Desktop, đợi trạng thái **Engine running**. Lỗi `failed to connect to the docker API at npipe:////./pipe/dockerDesktopLinuxEngine` nghĩa là Docker chưa mở xong.
2. `npm install`, rồi `npx supabase start` (lần đầu tải image, vài phút). Máy yếu: `npx supabase start -x studio,postgres-meta,imgproxy,edge-runtime,logflare,vector,supavisor` (mất Studio). Dòng `Not linked.` của `npx supabase status` không phải lỗi.
3. `npx supabase status` → `API URL` (`http://127.0.0.1:54321`), `Publishable key`, `Secret key` → điền vào `.env.local` (sao chép từ `.env.example`).
4. Studio: `http://127.0.0.1:54323`; hộp thư thử (Inbucket / Mailpit): cổng 54324; container database: `supabase_db_uit-connect`.
   Email kết nối của ứng dụng (C-06) gửi vào cổng SMTP 54325 của Mailpit (`[local_smtp] smtp_port = 54325`; sửa `config.toml` thì `npx supabase stop` rồi `start` lại, dữ liệu vẫn giữ): điền vào `.env.local` `SMTP_HOST=127.0.0.1`, `SMTP_PORT=54325` (để trống `SMTP_USER`, `SMTP_PASS`, `SMTP_SECURE`), `SUPABASE_SECRET_KEY` (Secret key của `npx supabase status`) và `NEXT_PUBLIC_SITE_URL=https://localhost:3000`, rồi xem thư ở `http://127.0.0.1:54324`. Thiếu `SMTP_HOST` hoặc secret key thì email giữ **Chờ gửi**.
5. Chạy migration mới trên database đang có dữ liệu: `npx supabase migration up --local`. Chạy lại từ đầu kèm seed: `npx supabase db reset` (nạp bộ small) hoặc `npm run mock:*`.
- Trang `https` gọi được API `http://127.0.0.1:54321` vì Chrome / Edge coi địa chỉ loopback là an toàn. Trình duyệt nào chặn (mixed content) thì bật `[api.tls] enabled = true` trong `supabase/config.toml` và đổi URL sang `https`.
- `supabase/config.toml` chỉ áp dụng cho local: `site_url = "https://localhost:3000"`, `additional_redirect_urls = ["https://localhost:3000/**", "https://127.0.0.1:3000/**"]`, `minimum_password_length = 8`, `otp_expiry = 900`, `jwt_expiry = 3600`, `[auth.hook.custom_access_token]` bật, `[db.seed]`.
- **Google / Apple ở local (L-14):** `[auth.external.google]`, `[auth.external.apple]` để `enabled = false` (nút báo "chưa được bật"). Muốn thử: tạo OAuth client ở Google Cloud Console / Apple Developer với redirect URI `http://127.0.0.1:54321/auth/v1/callback`, điền `client_id`, đặt khóa bí mật vào biến môi trường `SUPABASE_AUTH_EXTERNAL_GOOGLE_SECRET` / `SUPABASE_AUTH_EXTERNAL_APPLE_SECRET` (không ghi vào `config.toml`), đổi `enabled = true` rồi `npx supabase stop` + `start`. Callback của ứng dụng `https://localhost:3000/auth/callback` đã nằm trong `additional_redirect_urls`.

**Project Supabase thật** (làm đúng thứ tự)
1. `npx supabase link --project-ref <ref>` → `npx supabase db push`. **Không** nạp `supabase/seed/*` (mật khẩu chung `12345678`) và **không** chạy `supabase db reset --linked` (xóa database cloud rồi nạp seed).
2. **Sau khi** migration đã chạy: Authentication → Hooks → **Customize Access Token** → hàm `public.custom_access_token_hook` (claim `user_role`). Bật trước khi có hàm thì mọi lần đăng nhập đều lỗi.
3. Authentication → URL Configuration: Site URL và Redirect URLs của trang web (gồm `<site>/auth/confirm`).
4. Authentication → Providers → Email: mật khẩu tối thiểu 8 ký tự; thời hạn link email 900 giây. Google / Apple (L-14): bật ở Providers, điền Client ID + Secret; redirect URI ở phía Google / Apple là `https://<ref>.supabase.co/auth/v1/callback`; Redirect URLs của Supabase phải có `<site>/auth/callback`. **Confirm email** (project mới mặc định bật): tắt thì đăng ký xong vào thẳng trang hồ sơ (C-04, như Supabase local `enable_confirmations = false`); để bật thì Supabase chưa cấp phiên, người dùng về trang chủ, phải mở email xác nhận rồi mới đăng nhập. Nhóm chọn trước khi mở cho người dùng.
5. (Khuyến nghị) Authentication → Email Templates: link dạng `{{ .SiteURL }}/auth/confirm?token_hash={{ .TokenHash }}&type=email` (khôi phục: `&type=recovery&next=/reset-password`) để mở được trên thiết bị khác. Mẫu mặc định `{{ .ConfirmationURL }}` vẫn chạy nhưng chỉ đăng nhập được khi mở link trên đúng trình duyệt đã đăng ký.
6. Sau cùng mới điền URL + publishable key vào `.env.local`: có hai biến này là giao diện chuyển sang gọi backend. Điền thêm `SUPABASE_SECRET_KEY` (chỉ server) để khóa tài khoản ở trang Quản trị chặn luôn phiên Supabase Auth (L-13); thiếu thì vẫn khóa ở database, phiên cũ bị chặn khi làm mới token.
7. Email kết nối (C-06): ở máy chủ chạy Next, đặt `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASS`, `SMTP_SECURE` (`true` khi cổng 465) của dịch vụ gửi email, `MAIL_FROM` (địa chỉ người gửi đã xác minh với dịch vụ đó), `SUPABASE_SECRET_KEY` và `NEXT_PUBLIC_SITE_URL` (đường dẫn trong email). Chưa đặt thì kết nối vẫn tạo được, email giữ **Chờ gửi**.
8. Tạo quản trị viên đầu tiên bằng SQL: `update public."Profile" set role = 'admin' where id = '<uuid>';` (người đó đăng nhập lại để nhận claim mới). Sau đó quản trị viên nâng quyền GV / quản trị viên khác ở `/admin`.
- Ngày 08/12/2026 project thật **chưa chạy migration nào**.

## 5. Kiểm thử

| Lệnh | Cần | Kiểm tra |
|---|---|---|
| `npm run typecheck` | `npm install` | Kiểu TypeScript |
| `npm run build` | | Build Next.js |
| `npm run test:db` (`supabase/tests/local/run.sh`) | PostgreSQL 15+ có contrib `unaccent`; biến `PGURL` | Migration, trigger, RLS, RPC, hook trong phiên mới của `supabase_auth_admin` (`20_tests.sql`): **427 kiểm tra** |
| `npm run test:ucai` (`tests/ucai/ucai.test.ts`) | `npm install` (không cần mạng, khóa AI hay Supabase) | UCAI (`docs/NGHIEP-VU.md` mục 18.4): tóm tắt trích câu, route `/api/ai/summarize` với mô hình giả nói chuẩn OpenAI, rút chữ PDF, hết hạn mức Gemini, proposal: **22 kiểm tra** |
| `npm run test:backend` (`tests/backend/run.sh`) | thêm PostgREST 12 (`POSTGREST_BIN`, hoặc `POSTGREST_DOCKER=1` để chạy image `postgrest/postgrest:v12.2.12`) | **22 kịch bản** end-to-end theo FLOW qua PostgREST với RLS thật, đúng đường frontend gọi: Zod + `lib/services` (ghi), `server/bridge/reads` (đọc) |

- `SEED=none|demo|small|large` nạp bộ mock trước khi test; `REUSE_DB=1` dùng lại database của lần chạy trước (bỏ bước nạp).
- Database test tạo mới mỗi lần (`uitc_test`, `uitc_backend_test`) với file giả lập Supabase `supabase/tests/local/00_supabase_stub.sql`. **Không chạy file giả lập này trên Supabase thật.** Stub không có Auth / Storage / Realtime thật, nên migration mới phải thử thêm trên Supabase local.
- Windows không cài psql: dùng container `uitc-pg` (PostgreSQL 17, cổng máy 54329, repo mount ở `/repo`). Trên Git Bash giữ `MSYS_NO_PATHCONV=1`:

```bash
docker run -d --name uitc-pg -p 54329:5432 -e POSTGRES_PASSWORD=postgres -v "$PWD":/repo postgres:17-alpine
docker exec uitc-pg apk add --no-cache bash
# test SQL (chạy trong container); dòng PASS in ra stderr
MSYS_NO_PATHCONV=1 docker exec -w /repo -e SEED=large -e PGURL=postgres://postgres:postgres@localhost:5432/postgres uitc-pg bash supabase/tests/local/run.sh
# test end-to-end (psql trong container, PostgREST bằng Docker, test chạy trên máy)
PSQL_DOCKER=uitc-pg POSTGREST_DOCKER=1 POSTGREST_DB_HOST=host.docker.internal:54329 SEED=large \
  PGURL=postgres://postgres:postgres@localhost:5432/postgres bash tests/backend/run.sh
```

- **Kết quả gần nhất (11/12/2026, nhánh `fix/thanh-vien-dang-ban-ket-noi`, U-91):** `SEED=none`: `test:db` 449 kiểm tra đạt (thêm 7 kiểm tra U-91: DN thấy SV của yêu cầu đang chờ đang bận, người ngoài nhóm bị chặn `42501`, trưởng nhóm thấy thành viên đang bận, SV đang bận gửi cá nhân / nhóm bị chặn `23514`, SV không bận thì danh sách trống và gửi được), `test:backend` 23/23 (thêm kiểm tra `busyMembers` và chặn gửi khi đang bận). Migration `20261211000004` chạy thật trên Supabase local (`npx supabase migration up --local`); `list_busy_members` với phiên DN TMA trả đúng hai thành viên đang bận của nhóm UIT AI Lab FinTech. `typecheck`, `build` đạt.
- **Kết quả trước (11/12/2026, nhánh `fix/mock-large-linh-vuc-cong-nghe`, U-90):** `SEED=large` với `02_bulk_lib.sql` mới: nạp đủ bộ large (`seed_bulk.verify()` gồm kiểm tra mới: bài sinh thêm chỉ gắn lĩnh vực đang dùng và công nghệ trong `SKILL_GROUPS`), `test:db` 442 kiểm tra đạt (`ALL TESTS PASSED`), `test:backend` 23/23 (21 giây). 12 lĩnh vực đều có bài, mỗi lĩnh vực khoảng 4.200–5.300 bài; công nghệ ngoài danh mục chỉ còn ở 81 bài của bộ demo.
- **Kết quả trước (11/12/2026, nhánh `feature/bao-mat-va-rieng-tu`, U-88):** `typecheck`, `build` đạt. Không chạy lại `test:db` / `test:backend` (không đổi database; bộ `test:backend` chạy PostgREST không có Supabase Auth nên không thử được đổi email / mật khẩu). Thay vào đó thử trên Supabase local thật bằng tài khoản tạm (tạo rồi xóa): mật khẩu sai → `invalid_credentials` và phiên cũ giữ nguyên; trùng mật khẩu cũ → `same_password`; đổi mật khẩu xong `signOut({ scope: 'others' })` làm thiết bị khác không làm mới phiên được (`refresh_token_not_found`), thiết bị đang dùng vẫn đăng nhập; email đã có → `email_exists`; đổi email gửi 2 email xác nhận (Mailpit), mở liên kết ở email cũ là đổi xong, liên kết ở email mới báo `otp_expired`; `signOut({ scope: 'global' })` chạy được. `securityInfo` qua `/api/bridge` với phiên thật của SV, GV trả đúng email, cách đăng nhập, phiên bản điều khoản; khách bị chặn; khách mở `/settings/security` bị chuyển về `/login?next=…`.
- **Kết quả trước (11/12/2026, nhánh `fix/linh-vuc-va-cong-nghe-ky-nang` dựng trên `develop` sau PR #22):** 443/443 kiểm tra SQL với `SEED=none` và với `SEED=small` (thêm 5 kiểm tra U-86: 12 lĩnh vực đang dùng, đổi tên tại chỗ, lĩnh vực mới dùng được, lĩnh vực đã tắt và tên cũ bị chặn `23514`); 23/23 kịch bản end-to-end với `SEED=none` (thêm kiểm tra U-86: lọc "Large Language Models (LLM)" ra bài gắn nhãn "LLM"). Migration `20261211000002` + `20261211000003` chạy thử trên Supabase local thật (bộ large) trong giao dịch rồi `rollback`, chạy hai lần liền không lỗi; **chưa** chạy thật trên Supabase local (`npx supabase migration up --local`). `tagSlug` khớp `app.slugify` ở cả 88 tên của danh mục mới.
- **Kết quả trước (11/12/2026, nhánh `fix/bo-loc-bai-dang` dựng trên `develop` sau PR #20):** 23/23 kịch bản end-to-end với `SEED=none` (thêm kiểm tra U-84 trong kịch bản tìm kiếm); chưa chạy lại `test:db` (không đổi database).
- **Kết quả trước (11/12/2026, nhánh `feature/giao-dien-theo-luong-du-lieu` dựng trên `develop` sau PR #18):** 438/438 kiểm tra SQL (`SEED=none`); 23/23 kịch bản end-to-end với `SEED=none` và với `SEED=large`. RPC `home_overview` (U-41) khoảng 70 ms trên bộ large (56.049 bài). Migration `20261210000002`–`05` và `20261211000001` đã chạy trên Supabase local thật (bộ large). Lần trước (10/12/2026, `fix/ton-dong-muc-21`): 427/427 kiểm tra SQL; 22/22 kịch bản end-to-end với `SEED=none` và với `SEED=large` (18 giây; nạp bộ large cần sửa D-20). Tìm theo đầu từ (D-03) trên bộ large: trang đầu của "h" 0,14 ms, đếm 45.668 bài khớp 25 ms, "nguy" 22 ms. Migration `20261210000002`–`05` **chưa chạy trên Supabase local thật**, chỉ chạy trên database thử của hai bộ test.
- **Kết quả trước (10/12/2026, nhánh `feature/ket-noi-email`):** `SEED=large` (sau khi sửa D-18): 379/379 kiểm tra SQL, 20/20 kịch bản end-to-end (giảng viên đọc hàng đợi 3,0 giây), nạp đủ 56.081 bài (81 bài của bộ demo + 56.000 bài sinh thêm), khoảng 7.700 kết nối. `SEED=none`: 379/379, 20/20; gửi thử email kết nối thật (UC1 yêu cầu, UC2 lời mời, UC3 từ chối) qua Mailpit của Supabase local: đúng người nhận To / Bcc / Reply-To, gọi lại không gửi trùng.
- **Tài khoản thử** (`supabase/tests/local/10_test_accounts.sql`, `tests/backend/harness.ts`):

| Mã | Vai trò | Đặc điểm |
|---|---|---|
| A, B, D | student | Email `@gm.uit.edu.vn`, có MSSV |
| A2 | student | Email ngoài trường, không có MSSV |
| C, C2 | company | |
| L | lecturer | Nâng quyền bằng SQL |
| Q | admin | Nâng quyền bằng SQL; dùng cho kịch bản Quản trị tài khoản (L-13) |
| X | student | Đăng ký với `role: 'admin'` → bị hạ thành student |

- Viết test SQL: `test.ok(điều_kiện, mô_tả)`, `test.err(câu_lệnh, SQLSTATE_mong_đợi, mô_tả)`; giả đăng nhập bằng `select test.login('A'); set role authenticated;`.

## 6. Dữ liệu mock

| Bộ | Mô phỏng | Tài khoản | Bài đăng | Kết nối | Thông báo | Thời gian nạp |
|---|---|---|---|---|---|---|
| `demo` | Dữ liệu giả của frontend | 20 | 81 | | | vài giây |
| `small` (mặc định của `supabase db reset`) | Web mới chạy khoảng 5 tháng | ~230 | ~400 | ~80 | ~1.100 | vài giây |
| `large` | Web đã chạy khoảng 3 năm | ~21.600 | ~56.000 | ~7.700 | ~82.000 | khoảng 1 phút |

- `npm run mock:small | mock:large | mock:demo` **xóa toàn bộ database local** (chạy lại migration) rồi nạp bộ tương ứng; `npm run mock:status` cho biết database đang chứa bộ nào và số dòng chính. Đổi bộ xong thì đăng xuất rồi đăng nhập lại (phiên cũ trỏ tới tài khoản không còn).
- Chưa điền biến Supabase thì web không dùng các bộ này mà chạy dữ liệu giả của frontend (`src/api/mock`).

**Tài khoản** (mật khẩu chung `12345678`)
- **Bộ demo** (có trong cả ba bộ): SV trưởng nhóm có kết nối `24521981@gm.uit.edu.vn`; SV khác `s-van@gm.uit.edu.vn`, `s-huy@gm.uit.edu.vn`, `s-minhanh@gm.uit.edu.vn`, `s-duy@gm.uit.edu.vn`, …; GV `hoangltb@uit.edu.vn`, `lehoangnam@uit.edu.vn`; DN `contact@tma.vn`, `contact@mbb.vn`, `contact@kms.vn`, `contact@zalo.vn`, `contact@technova.vn`, `contact@vng.vn`, `quan.tran@fsoft.com.vn`. Bộ demo của Supabase không có quản trị viên (dùng `quantri@uit-connect.test` của bộ small / large, hoặc nâng quyền một tài khoản bằng SQL như mục 4 bước 7). Chế độ dữ liệu mẫu của frontend có quản trị viên `admin@uit.edu.vn` (L-13; tự thêm vào bộ nhớ trình duyệt cũ khi tải trang).
- **Bộ small / large** thêm tài khoản sinh tự động, đều dùng tên miền dành riêng `.test` (không gửi được thư tới người thật): quản trị `quantri@uit-connect.test`; GV `gv001@uit-connect.test`… (small: gv001–gv006, large: gv001–gv060); DN `dn0001@dn.uit-connect.test`… (dn0001–dn0024 / dn0001–dn1500); SV `<MSSV>@sv.uit-connect.test` (180 / 20.000).
- MSSV dạng `<khóa>52<số thứ tự từ 5000>`: small gồm khóa 22–25, 45 SV mỗi khóa (`22525000`, `23525000`, …); large gồm khóa 21–25, mỗi khóa `xx525000`–`xx528999`. Tên người, DN, nhóm trong small / large là tên tự đặt.
- GV nào cũng thấy hàng đợi duyệt bài. Có một báo cáo spam đang mở (một trưởng nhóm gửi 5–6 yêu cầu trong vài phút) cho GV / quản trị.

Tìm tài khoản theo tình huống (Studio → SQL Editor):

```sql
-- Trưởng nhóm đang có kết nối triển khai
select u.email, t.name as nhom, cr.phase
  from public."ConnectionRequest" cr
  join public."TeamMember" m on m.team_id = cr.team_id and m.member_role = 'leader' and m.membership_status = 'active'
  join public."StudentTeam" t on t.id = cr.team_id
  join auth.users u on u.id = m.profile_id
 where cr.status = 'in_progress' limit 10;
-- Doanh nghiệp có nhiều yêu cầu đang chờ phản hồi
select u.email, c.name, count(*) as dang_cho
  from public."ConnectionRequest" cr
  join public."Company" c on c.id = cr.company_id
  join auth.users u on u.id = c.owner_id
 where cr.status = 'pending' and cr.direction = 'team_to_company'
 group by u.email, c.name order by dang_cho desc limit 10;
-- Sinh viên đang có lời mời vào nhóm
select u.email, t.name as nhom
  from public."TeamMember" m
  join public."StudentTeam" t on t.id = m.team_id
  join auth.users u on u.id = m.profile_id
 where m.membership_status = 'invited' limit 10;
```

**Dữ liệu có gì:** đủ các nhánh của FLOW: bài chờ duyệt / đã duyệt / bị từ chối / quá hạn duyệt / bị gỡ duyệt / đã ẩn / đã xóa; nhóm có thành viên được mời, đã rời, từ chối; kết nối chờ phản hồi, bị từ chối, đã rút, hết hạn, đang ở từng giai đoạn, đã hủy, đã hoàn thành kèm đánh giá; kết nối DN → sản phẩm; báo cáo spam; thông báo của các sự kiện gần đây. Mốc thời gian tính lùi từ lúc nạp, nên yêu cầu / lời mời / bài đang chờ còn hạn ngay sau khi nạp; vài ngày sau cron chuyển dần sang hết hạn (muốn dữ liệu "mới" thì nạp lại). Mỗi lần nạp ra cùng một bộ (giá trị ngẫu nhiên suy từ khóa cố định).

**An toàn**
- Chỉ dùng cho Supabase local. `01_demo.sql` từ chối chạy khi database đã có tài khoản không phải mock, hoặc đã nạp mock rồi; `scripts/mock-data.mjs` chỉ làm việc với container `supabase_db_uit-connect`.
- Dữ liệu ghi khi tắt trigger (`session_replication_role = replica`) cho nhanh, nên seed tự ghi dữ liệu dẫn xuất (cuối `01_demo.sql` và `seed_bulk.run()` gọi `app.refresh_post_owner(...)`). Cuối lần nạp, `seed_bulk.verify()` kiểm tra khóa ngoại và các luật do trigger giữ (một SV chỉ ở một kết nối đang triển khai, nhãn đúng nhóm, mỗi nhóm có trưởng nhóm, …); có lỗi thì hủy cả lần nạp.

| File | Nội dung |
|---|---|
| `supabase/seed/01_demo.sql` | 20 tài khoản demo, sinh từ `src/api/mock/seed.ts` bằng `npm run seed:gen` (UUID v5 cố định từ id mock; dòng mock vi phạm luật database thì script báo lỗi kèm id) |
| `supabase/seed/02_bulk_lib.sql` | Thư viện sinh dữ liệu (schema tạm `seed_bulk`: từ vựng, hàm sinh, hàm kiểm tra) |
| `supabase/seed/03_small.sql`, `03_large.sql` | Cấu hình JSON của bộ small / large |
| `scripts/generate-seed.ts`, `scripts/mock-data.mjs` | Sinh `01_demo.sql`; lệnh `npm run mock:*` |

Muốn bộ có quy mô khác: sao chép `03_small.sql`, đổi các số trong cấu hình (số SV, DN, nhóm, bài toán, sản phẩm, số ngày hoạt động, …) rồi nạp theo thứ tự `01_demo.sql` → `02_bulk_lib.sql` → file mới.
