# Luồng chức năng (FLOW) — UIT Connect

> Phần D của bộ tài liệu (mục 19): các luồng giao diện theo vai trò: ai làm, màn hình, các bước, kết quả, file code.
> Số mục đánh liên tục trong bộ tài liệu: 1–11 `CLAUDE.md`, 12–18 `docs/NGHIEP-VU.md` (luật, quyền; bảng phân quyền route ở mục 12.6), 20–23 `docs/TRANG-THAI.md` (tra mã C/B/L/T/S/U/Q/D).
> **Giao diện khác file này thì code đúng** (`src/`). Đổi luồng thì sửa file này trong cùng PR.

## 19. Luồng chức năng (FLOW)

Quyền theo vai trò khai báo ở `src/constants/roles.ts`, route bị chặn ở `src/proxy.ts` (bảng ở mục 12.6). Hàm dữ liệu nằm trong `src/api/` (hai chế độ, mục 1). Đường dẫn code dưới đây tính từ `src/`.

**Trạng thái bài đăng (theo frontend):**

```
           đăng tải / sửa
 (mới) ─────────────────────▶ Chờ duyệt ──GV duyệt──▶ Đã duyệt (công khai) ◀──hiển thị lại── Đã ẩn
                                 │  ▲                        │  │                                 ▲
                       GV từ chối │ gửi lại / sửa             │  └───────────── chủ bài ẩn ───────┘
                                 ▼  │                        │
                               Từ chối ◀──── GV gỡ duyệt ────┘
          Sửa một bài Đã duyệt / Đã ẩn / Từ chối  ──▶ quay về Chờ duyệt
```

**Trạng thái kết nối (theo frontend):**

```
 Chờ phản hồi ──bên nhận chấp nhận──▶ Đang triển khai ──DN hoàn tất──▶ Đã hoàn thành
   │      │                          (1 Chờ phê duyệt → 2 Thực hiện → 3 Kết thúc)
   │      └─bên nhận từ chối──▶ Đã từ chối            │
   └─bên gửi rút──▶ Đã rút (giữ lịch sử)              └─một trong hai bên hủy──▶ Đã hủy
   (quá thời hạn phản hồi mà bên nhận chưa trả lời ──▶ hiện như Đã từ chối, lý do "Hết hạn phản hồi")
```

### 19.1 Đăng ký
- **Ai:** khách. GV và quản trị viên **không** tự đăng ký. **Màn hình:** `/register/student`, `/register/company` (Figma 2, 3); công tắc Sinh viên / Doanh nghiệp đổi giữa hai trang.
- **Các bước:** chọn loại tài khoản → SV nhập Họ và tên*, Email* (mọi email, C-02), Ngành* (12 ngành của UIT; dưới ô hiện khoa tự suy ra theo ngành, L-09), Khóa (6 khóa gần nhất theo năm hiện tại), Số điện thoại, Mật khẩu* (≥ 8); DN nhập Tên doanh nghiệp*, Họ tên người đại diện* (L-08), Email*, Số điện thoại, Website, Mật khẩu* → tick đồng ý Điều khoản dịch vụ và Chính sách quyền riêng tư (link mở tab mới) → **Đăng ký**.
- **Kiểm tra:** thiếu trường bắt buộc, email sai định dạng / đã tồn tại, mật khẩu < 8, chưa tick đồng ý → báo lỗi ngay dưới ô.
- **Kết quả:** tạo tài khoản và **tự đăng nhập luôn** (C-04, thay C-03): vào thẳng trang chính của vai trò (SV **Bài toán doanh nghiệp** `/problems`, DN **Sản phẩm sinh viên** `/products`; U-11) kèm lời chào "Chào mừng … đến với UIT Connect", ở cả hai chế độ. Có `?next=` (khách bấm **Tạo tài khoản** ở popup "Đăng nhập để xem chi tiết") thì quay lại đúng bài đó, đổi Sinh viên / Doanh nghiệp vẫn giữ `next` (U-42; dòng báo ở đầu form đã bỏ, U-70). Đổi Sinh viên / Doanh nghiệp ngay trong form, không tải trang khác: chữ đã nhập giữ nguyên, địa chỉ và tiêu đề tab đổi theo (U-71). Project bật xác nhận email thì chưa đăng nhập được: về trang chủ kèm "Đăng ký thành công. Hãy mở email xác nhận tài khoản rồi đăng nhập." Họ tên người đại diện lưu vào `Profile.full_name`, tên DN vào `Company.name` (L-08); ngành lưu ở `Profile.major`, khoa tra từ bảng `Major` (L-09). Thẻ sản phẩm vẫn hiện theo khoa; trang hồ sơ SV hiện ngành.
- **Đăng ký bằng Google / Apple (L-14):** ở `/login` bấm **Google** / **Apple** → đăng nhập ở trang của nhà cung cấp → `/auth/callback` → lần đầu thì tài khoản ở trạng thái **chưa hoàn tất đăng ký** và bị đưa tới `/register/complete`: chọn Sinh viên / Doanh nghiệp, form như trên nhưng không có mật khẩu, email lấy từ nhà cung cấp (khóa), họ tên điền sẵn → **Hoàn tất đăng ký** (RPC `complete_signup`) → trang chính của vai trò. Chưa hoàn tất thì mọi trang khác (trừ điều khoản, chính sách) đều chuyển về `/register/complete`. Nhà cung cấp chưa được bật trên project thì nút báo "Đăng nhập bằng … chưa được bật". Chế độ dữ liệu mẫu: nút mở popup nhập email + họ tên giả lập tài khoản Google / Apple.
- **Code:** `features/auth/components/register-form.tsx`, `api/auth.ts` (`registerStudent`, `registerCompany`; chế độ Supabase `registerStudentAccount`, `registerCompanyAccount`), `server/bridge/actions.ts` (`registerAction`, `startOAuthAction`, `completeSignupAction`), `app/auth/callback/route.ts`, `app/(auth)/register/complete/page.tsx`, `features/auth/components/complete-signup-form.tsx`.

### 19.2 Đăng nhập
- **Ai:** khách (một form cho mọi vai trò). **Màn hình:** `/login` (Figma 4).
- **Các bước:** Email + Mật khẩu → (tùy chọn) Ghi nhớ đăng nhập → **Đăng nhập**.
- **Kết quả:** có `?next=` → quay lại đúng trang đó (dòng báo "Đăng nhập để xem chi tiết bài đăng." ở đầu form đã bỏ, U-70; link **Đăng ký** giữ `next`; U-42); không có → trang chính của vai trò (SV `/problems`, DN `/products`, GV `/review`, quản trị viên `/admin`). Ghi nhớ: dữ liệu mẫu giữ 30 ngày / hết khi đóng trình duyệt; chế độ Supabase phiên tự làm mới, ô này chưa có tác dụng (L-17).
- **Lỗi:** sai email hoặc mật khẩu → một câu chung "Email hoặc mật khẩu không đúng" dưới form (L-23). Chưa xác nhận email / bị khóa có câu riêng (cả khi đăng nhập bằng Google / Apple: `/login?error=locked`; lỗi từ nhà cung cấp: `?error=oauth`).
- **Liên quan:** "Quên mật khẩu?" → `/forgot-password` (Figma 5): nhập email → báo đã gửi link khôi phục (hiệu lực 15 phút) → bấm link trong email → `/reset-password`: **Mật khẩu mới*** + **Nhập lại mật khẩu mới*** (≥ 8 ký tự, khớp nhau) → **Đặt mật khẩu mới** → báo thành công, nút **Đăng nhập** (L-12). Link hết hạn / đã dùng → `/forgot-password?error=expired` báo rõ để gửi lại. Chế độ dữ liệu mẫu không gửi email: trang "đã gửi" có link **Mở liên kết trong email (dữ liệu mẫu)**. **Google** / **Apple**: xem 19.1 (L-14). Đang đăng nhập mà mở `/login`, `/register` → về trang chính.
- **Nhiều tab (S-07):** mọi tab của một trình duyệt dùng chung một phiên. Đăng nhập tài khoản khác hoặc đăng xuất ở một tab (hay phiên hết hạn) thì tab khác đang mở hiện hộp thoại **Phiên đăng nhập đã thay đổi**, không đóng được, chỉ có **Tải lại trang**: tab đó không còn thao tác dưới tài khoản cũ. Muốn dùng hai tài khoản cùng lúc thì mở cửa sổ ẩn danh hoặc trình duyệt khác.
- **Code:** `features/auth/components/login-form.tsx`, `hooks/use-session.tsx`, `proxy.ts`, `components/shared/providers/session-watcher.tsx`, `lib/session-sync.ts`.

### 19.3 Đăng xuất
- **Ai:** SV, DN, GV, quản trị viên. Bấm avatar trên header (header chỉ hiện avatar; rê chuột hiện tên + vai trò, U-23) → popup tài khoản (Figma "1. Cửa sổ tài khoản") → **Đăng xuất** → "Bạn có chắc muốn đăng xuất không?" (Figma "2. Cửa sổ đăng xuất") → **Đăng xuất**.
- **Kết quả:** xóa phiên, tải lại trang chủ với header của khách; tab khác đang mở báo phiên đã thay đổi (19.2, S-07). **Code:** `features/auth/components/account-menu.tsx`.

### 19.4 Tạo yêu cầu kết nối (hai chiều, kèm email: yêu cầu 10/12/2026, UC1–UC3)
- **a) SV → bài toán của DN (UC1).** Điều kiện: đăng nhập SV, bài toán đã duyệt, còn hạn, SV / nhóm chưa có yêu cầu đang mở cho bài này. Các bước: tìm bài toán ở **Bài toán doanh nghiệp** → `/problems/[id]` (Figma 8) → **Tạo kết nối bài toán** → popup "Tạo kết nối bài toán":
  1. **Người gửi**: **Hình thức kết nối** (Kết nối cá nhân, hoặc Kết nối theo nhóm → chọn nhóm; chỉ trưởng nhóm đại diện nhóm, nhóm mình chỉ là thành viên bị làm mờ, không chọn được kể cả bằng bàn phím, U-45) và danh sách **Thành viên nhận thông báo** (tên + email; mặc định cả nhóm, bấm **Bỏ** với người không cần nhận, **Thêm lại** được; người bị bỏ không nhận thông báo trên nền tảng lẫn bản sao email; cá nhân: bản sao gửi về chính mình; U-54);
  2. **Hồ sơ proposal*** (1 tệp PDF / DOCX / PPTX, ≤ 10 MB; U-54);
  3. **Mô tả cơ bản nội dung proposal*** (≥ 20 ký tự; lưu vào *Đề xuất kỹ thuật*); nút **UCAI tóm tắt** rút gọn nội dung đã viết thành 2–3 câu, sửa lại được (U-54);
  4. **Nội dung email gửi doanh nghiệp*** (có sẵn mẫu theo tư cách / nhóm; lưu kèm yêu cầu làm *Thư ngỏ*); email luôn được gửi (U-54 bỏ ô bật / tắt gửi email);
  5. **Người nhận**: DN sở hữu bài toán (tên + email), không đổi được, chỉ để kiểm tra lại;
  6. dòng **Hạn phản hồi: 7 ngày kể từ ngày gửi** (ghi ngày hết hạn nếu gửi hôm nay; quá hạn mà DN chưa phản hồi thì yêu cầu tự hết hạn; người gửi không chọn, U-54);
  7. **Tạo yêu cầu kết nối**, hoặc đóng bằng **Hủy**, nút X, bấm ra ngoài popup, Esc (đang gửi thì không đóng). Đã điền gì thì hỏi **Thoát khỏi form?** ("Thông tin bạn đã điền không được hệ thống lưu nháp…"): **Đồng ý** → đóng và xóa nội dung đã điền; **Tiếp tục điền** → ở lại (U-54).
  
  Kết quả: thông báo nổi **"Tạo kết nối thành công."** kèm tình trạng email; yêu cầu nằm ở tab **Chờ phản hồi** của **Tiến trình kết nối** (DN lọc **Gửi tới bạn**, SV lọc **Bạn đã gửi**; U-21); nút cam **Tạo kết nối bài toán** đổi thành nút xanh **Xem tiến trình kết nối**, phía trên ghi "Đã gửi kết nối, đang chờ phản hồi." / "Kết nối đang triển khai." (U-85); DN nhận thông báo và email (nội dung SV viết, tên bài toán, liên hệ của người gửi, đường dẫn mở chi tiết kết nối; trả lời email là trả lời người gửi). Chế độ Supabase: tạo yêu cầu → tải proposal → gửi email; tải proposal lỗi thì gỡ yêu cầu vừa tạo và báo gửi lại.
- **b) DN → sản phẩm của SV (UC2, C-05).** Điều kiện: đăng nhập DN, sản phẩm đã duyệt, DN có bài toán đang mở (đã duyệt, còn hạn, chưa có nhóm thực hiện). Các bước: tìm sản phẩm ở **Sản phẩm sinh viên** → `/products/[id]` (Figma 9; xem thêm nhóm / SV qua thẻ tác giả) → **Tạo kết nối sản phẩm** → popup "Tạo kết nối sản phẩm": **Bài toán mời kết nối*** (bài đã mời chủ sản phẩm này bị khóa), **Người nhận** (toàn bộ thành viên nhóm, sản phẩm cá nhân: chính SV đăng; tên + email, không đổi được, chỉ để kiểm tra lại), **Nội dung email gửi sinh viên*** (mẫu: nhu cầu kết nối của DN), **Người gửi** (tên + email của DN, bản sao email gửi về đây; kèm thông tin liên hệ cuối email: email, điện thoại, website, người đại diện từ hồ sơ DN, thiếu thì nhắc **Sửa hồ sơ**), dòng **Hạn phản hồi: 7 ngày kể từ ngày gửi** → **Gửi lời mời kết nối**. Thoát khi đã chọn / sửa thì hỏi lại như UC1 (U-54). Kết quả: "Tạo kết nối thành công.", lời mời nằm ở **Chờ phản hồi**; người nhận được thông báo và email (kèm liên hệ của DN, đường dẫn mở thẳng trang bài toán). DN mời cùng một sản phẩm vào nhiều bài toán khác nhau được; đã có kết nối (đang chờ / đang triển khai) với sản phẩm thì nút cam **Tạo kết nối sản phẩm** đổi thành nút xanh **Xem tiến trình kết nối**, mời vào bài toán khác qua link **Mời vào bài toán khác** bên dưới (U-85).
- **c) SV phản hồi lời mời của DN (UC3).** Email mời mở `/problems/[id]`; khi có lời mời đang chờ, khu vực **Tạo kết nối** thành **Từ chối** / **Đồng ý** (chỉ trưởng nhóm, hoặc chính SV với sản phẩm cá nhân; thành viên khác thấy "Chỉ Trưởng nhóm có thể đồng ý hoặc từ chối" và chỉ xem bài) kèm link **Xem chi tiết lời mời**. Popup chi tiết lời mời (`/connections`) có cùng hai nút.
  - **Từ chối** → "Bạn có chắc chắn muốn từ chối…?" + **Lý do từ chối*** + **Nội dung email từ chối*** (mẫu; lưu làm ghi chú lý do, ≤ 2000 ký tự) → **Xác nhận từ chối** → **Đã từ chối**.
  - **Đồng ý** → **Thông tin nhóm*** (mẫu: tên nhóm, thành viên, khoa, sản phẩm liên quan, chỗ điền kinh nghiệm) + **Nội dung email đồng ý*** (mẫu kèm họ tên, email, điện thoại của trưởng nhóm và cam kết chủ động liên hệ trong 3 ngày làm việc) → **Đồng ý kết nối** → **Đang triển khai** (giai đoạn 1); thông tin nhóm hiện ở tab Mô tả.
  - Email phản hồi gửi DN, bản sao cho các thành viên nhóm. Thông báo nổi báo đã đồng ý / từ chối kèm tình trạng email.
- **Email (C-06):** mỗi thao tác (yêu cầu, đồng ý, từ chối) lưu một email, xem ở tab Mô tả mục **Email thông báo** (Đã gửi / Chờ gửi / Gửi lỗi, nội dung). Gửi lỗi hoặc máy chủ chưa cấu hình SMTP: thao tác chính vẫn thành công, thông báo nổi nói rõ; người gửi bấm **Gửi lại**. Chế độ dữ liệu mẫu không gửi email thật.
- Khách không mở được trang chi tiết bài (popup mời đăng nhập, 19.17; U-42). GV và chủ bài không có nút kết nối (chủ bài thấy nút **Chỉnh sửa**, mục 19.15). Bài toán đã hết hạn vẫn mở xem được nhưng không gửi kết nối được; ai đã có kết nối thấy nút **Xem tiến trình kết nối** (U-05, U-85).
- **Code:** `features/marketplace/components/connect-problem-modal.tsx`, `connect-product-modal.tsx`, `problem-detail-view.tsx`, `product-detail-view.tsx`; `features/connections/components/respond-invitation-modals.tsx`, `mail-result.tsx`, `features/connections/mail-templates.ts`; `api/connections.ts` (`sendProblemConnection`, `inviteProductToProblem`, `respondToConnection`, `resendConnectionMails`, `findInvitationSync`), `api/backend/upload.ts` (`attachProposal`); `server/bridge/actions.ts` (`sendConnectionRequestAction`, `respondConnectionAction`, `deliverConnectionMailAction`, `discardConnectionAction`); `lib/mail/`.

### 19.5 Rút yêu cầu kết nối
- **Ai:** bên gửi (người gửi hoặc trưởng nhóm), khi yêu cầu còn **Chờ phản hồi**.
- **Các bước:** `/connections` → tab **Chờ phản hồi** (lọc **Bạn đã gửi**) → mở yêu cầu → **Rút yêu cầu** (hoặc ⋮ → Rút yêu cầu) → xác nhận.
- **Kết quả:** chuyển sang **Đã rút**, vẫn thấy ở tab **Đã kết thúc**, lọc **Đã dừng** (L-07); bên nhận được thông báo "Yêu cầu kết nối đã được rút". Gửi lại yêu cầu mới được. **Code:** `api/connections.ts` (`withdrawConnection`).

### 19.6 Chỉnh sửa nội dung yêu cầu kết nối
- **Ai:** bên gửi, khi yêu cầu còn **Chờ phản hồi**. Mở yêu cầu → ⋮ → **Chỉnh sửa yêu cầu** → sửa *Bối cảnh & Mục tiêu hợp tác*, *Đề xuất kỹ thuật & Proposal*, *Tài nguyên & Hỗ trợ* → **Lưu thay đổi**.
- **Kết quả:** tab Mô tả cập nhật, thời hạn phản hồi được gia hạn, bên nhận được thông báo (L-06). Sau khi bên nhận chấp nhận thì không sửa được nữa.
- **Code:** `features/connections/components/edit-request-modal.tsx`, `api/connections.ts` (`updateConnectionRequest`).

### 19.7 Hoàn thành kết nối (tab **Tiến trình**, Figma 11)

| Giai đoạn | Ai thao tác | Nút |
|---|---|---|
| 1. Chờ phê duyệt | DN | **Phê duyệt** proposal (→ giai đoạn 2) hoặc **Từ chối** (→ Đã từ chối, popup lý do) |
| 2. Thực hiện | Chỉ trưởng nhóm (kết nối nhóm) hoặc chính SV (kết nối cá nhân); DN chỉ xem | **Báo cáo đạt 25% / 50% / 75% / 100%** → **Hoàn tất giai đoạn thực hiện** |
| 3. Kết thúc | DN | **Hoàn tất** → popup "Hoàn thành kết nối" (Figma 14) |

- Bên còn lại thấy nút xám: "Chờ phê duyệt", "Chờ doanh nghiệp xác nhận hoàn tất". Giai đoạn 2: thành viên không phải trưởng nhóm thấy "Chờ trưởng nhóm cập nhật tiến độ"; DN thấy "Chờ nhóm sinh viên cập nhật tiến độ" (kết nối cá nhân: "Chờ sinh viên…"). Quyền báo tiến độ: `api/connections.ts` (`canReportProgress`).
- **Popup Hoàn thành kết nối (U-55):** 1. **Người viết đánh giá**: DN (tên, email, người đại diện) để xác nhận; 2. **Điểm đánh giá*** 1–5 sao; 3. **Nhận xét về bên thực hiện*** (≥ 10 ký tự, công khai trên hồ sơ); 4. **Sản phẩm hoàn thiện** (không bắt buộc): tên + 1 tệp PDF / ảnh / Word / Excel / PowerPoint / ZIP ≤ 20 MB; 5. **Mô tả ngắn kết quả*** (≥ 20 ký tự, như Abstract) → **Gửi đánh giá và hoàn thành** (L-05). Chế độ Supabase tải tệp trước rồi mới hoàn thành; tải lỗi thì kết nối chưa hoàn thành.
- **Kết quả:** **Đã hoàn thành**, kết nối chuyển sang tab **Đã kết thúc**, tab Mô tả hiện đánh giá, kết quả và tệp sản phẩm (tải được); SV nhận thông báo kèm số sao. Trang bài toán thành bài **Đã giải quyết** (bên dưới).
- **Trang bài toán đã giải quyết (U-55):** `/problems/[id]` có nhãn **Đã giải quyết** trên ảnh bìa và ở thẻ bên phải (thay số ngày còn lại), nút kết nối thành "Bài toán đã được giải quyết" (khóa). Dưới phần đầu trang là khối **Kết quả giải quyết**: nhóm thực hiện (tên nhóm, thành viên, link hồ sơ) hoặc SV thực hiện, ngày hoàn thành, **Mô tả kết quả**, **Sản phẩm hoàn thiện** (tên + nút tải, chỉ hiện khi DN gửi kèm). Chế độ Supabase người không thuộc kết nối chỉ thấy nhãn và câu "Doanh nghiệp đã xác nhận bài toán này được giải quyết" (mục 21 của `docs/TRANG-THAI.md`).
- **Code:** `features/connections/components/connection-detail-modal.tsx`, `complete-connection-modal.tsx`, `features/marketplace/components/problem-solution-card.tsx`, `problem-detail-view.tsx`, `api/connections.ts` (`approveProposal`, `reportProgress`, `completeConnection`, `findProblemSolutionSync`), `api/problems.ts` (`isProblemSolved`).

### 19.8 Hủy kết nối; chấp nhận / từ chối yêu cầu
- **Ai hủy:** DN, hoặc phía SV (trưởng nhóm hiện tại / chính SV), khi kết nối **Đang triển khai** (B-05).
- **Các bước:** mở kết nối → ⋮ → **Hủy kết nối** → popup (Figma 13): Lý do hủy*, Mô tả thêm*, Đính kèm biên bản / thỏa thuận dừng hợp tác* → **Xác nhận hủy kết nối** → "Bạn có chắc muốn hủy kết nối không?" (Figma "4. Cửa sổ hủy kết nối") → **Có**.
- **Kiểm tra:** thiếu lý do / mô tả / tệp → "Phải nhập lý do và đính kèm biên bản thì mới hủy được kết nối".
- **Kết quả:** biên bản tải lên trước (bắt buộc, L-16), trạng thái **Đã hủy**, lý do hiện ở tab Mô tả và Tiến trình, bên còn lại nhận thông báo; bài toán mở lại nhận đề xuất khác.
- **Từ chối yêu cầu** (Figma 15): bên **nhận** bấm **Từ chối** → lý do + mô tả → **Xác nhận từ chối**; **Chấp nhận** để bắt đầu triển khai. Lời mời của DN thì SV phản hồi kèm thông tin nhóm / email (19.4c). Mọi nút chỉ báo thành công khi server nhận; lỗi thì báo đỏ và giữ popup để thử lại (D-15).
- **Code:** `components/shared/reason-modal/reason-modal.tsx`, `api/connections.ts` (`cancelConnection`, `rejectConnection`, `acceptConnection`).

### 19.9 Thêm project / product / paper
- **Ai:** mọi SV đăng được sản phẩm **cá nhân** (U-03); sản phẩm **của nhóm** chỉ trưởng nhóm đăng (L-25), tác giả là cả nhóm (L-18).
- **Màn hình:** `/forms/product` (Figma 18), vào từ **Thêm sản phẩm mới** ở trang Sản phẩm sinh viên, Hồ sơ sinh viên hoặc Quản lý bài đăng.
- **Các bước:** (1) **Loại nội dung**: **Dự án / Đồ án** (Project), **Sản phẩm hoàn thiện** (Product), **Bài báo khoa học** (Paper), mỗi loại có một câu giải thích (U-15); tên tiếng Anh xuống dòng dưới tên tiếng Việt, ba ô cao bằng nhau (U-30); thẻ không có chấm tròn, nội dung căn giữa, ô đang chọn có viền + nền màu thương hiệu (U-82) → (2) tải tệp đính kèm (JPG, PNG, PDF, ≤ 10 MB / tệp; L-11), mỗi tệp có ô **Khách xem được** (mặc định bật; U-22) → (3) Tiêu đề*, Mô tả sản phẩm*, Mô tả tóm tắt* (UCAI viết từ mô tả hoặc từ tệp PDF đính kèm, một nút **Tóm tắt lại**, mục 18.1), Kết quả nổi bật* (chữ tự do), Lĩnh vực* (chọn 1 trong 12 lĩnh vực, U-86), Công nghệ sử dụng* (bấm ô mở danh sách có **ô tìm kiếm** ở đầu, tick để chọn / bỏ chọn nhiều công nghệ; gõ tên chưa có thì có dòng **Thêm "…"**; danh sách U-86 ở `docs/NGHIEP-VU.md` mục 16), Link demo / GitHub / bài báo, Giảng viên hướng dẫn → (4) **Nhóm thực hiện** ("Đăng sản phẩm với tư cách"): mặc định **Cá nhân**, hoặc một nhóm mình là trưởng nhóm; chưa làm trưởng nhóm nhóm nào thì có link **Tạo nhóm** cạnh nhãn; sau khi đăng không đổi được cá nhân ↔ nhóm (ô chọn bị khóa khi sửa) → (5) **Đăng tải** / **Hủy**.
- **Tự động lưu nháp** (U-06): không còn nút **Lưu nháp**; form sản phẩm mới tự lưu vào trình duyệt khoảng 1 giây sau khi ngừng nhập (hook `useDraftAutosave`, 800 ms), dòng chữ cạnh nút báo giờ lưu gần nhất; mở lại form thì soạn tiếp từ nháp. Tệp chọn từ máy (chưa tải lên) lưu cùng bản nháp ở IndexedDB của trình duyệt (`src/lib/draft-files.ts`, U-80; chữ vẫn ở localStorage), mở lại form thì tệp hiện lại kèm ô **Khách xem được**; đăng xong hoặc **Xóa nháp** thì xóa cả tệp. Trình duyệt chặn / hết chỗ lưu trữ thì dòng chữ cạnh nút báo không lưu được tệp.
- **Hủy:** đã nhập gì thì hỏi "Hủy sản phẩm đang soạn?" → **Xóa nháp** → về Quản lý bài đăng (chưa nhập gì thì về luôn). Form sửa cũng có **Hủy** ("Hủy chỉnh sửa?" → **Bỏ thay đổi**). Lưu bài đang sửa không xóa bản nháp của bài mới đang soạn dở.
- **Kết quả:** sản phẩm **Chờ duyệt**, hiện trong Quản lý bài đăng; bản nháp bị xóa. Sản phẩm nhóm: tác giả là thành viên hiện tại của nhóm (thêm thành viên ở trang **Nhóm**); sản phẩm cá nhân: thẻ và trang chi tiết hiện tên SV thay cho tên nhóm. Chỉ công khai sau khi GV duyệt.
- **Code:** `features/management/components/product-form.tsx`, `form-shared.tsx`, `api/products.ts` (`createProduct`).

### 19.10 Thêm bài toán của doanh nghiệp
- **Ai:** DN. **Màn hình:** `/forms/problem` (Figma 17), vào từ **Thêm bài toán mới** ở trang Bài toán doanh nghiệp, Hồ sơ doanh nghiệp hoặc Quản lý bài đăng.
- **Các bước:** tải tệp → Tiêu đề*, Mô tả yêu cầu*, Mô tả tóm tắt* (UCAI viết từ mô tả hoặc từ tệp PDF đính kèm, mục 18.1) → Lĩnh vực* (12 lĩnh vực, U-86), Kỹ năng mong muốn* (≥ 1; ô chọn có tìm kiếm như Công nghệ sử dụng của sản phẩm, U-86), Hình thức hợp tác* (4 lựa chọn của enum, L-10), Thời hạn* (**từ hôm nay trở đi**, giờ VN; L-27), Quyền lợi khi hợp tác* (mỗi dòng một quyền lợi, có mẫu), Kết quả mong đợi* (có mẫu), Quy mô nhóm → **Đăng tải** / **Hủy**.
- **Tự động lưu nháp và Hủy:** như 19.9 ("Hủy bài toán đang soạn?" → **Xóa nháp**).
- **Kết quả:** bài toán **Chờ duyệt**; GV thấy trong hàng đợi duyệt; bản nháp bị xóa.
- **Code:** `features/management/components/problem-form.tsx`, `api/problems.ts` (`createProblem`).

### 19.11 Xóa yêu cầu đăng (bài Chờ duyệt)
- **Ai:** người quản lý bài (DN với bài toán, trưởng nhóm với sản phẩm nhóm, người đăng với sản phẩm cá nhân).
- **Các bước:** `/manage/company-posts` hoặc `/manage/student-posts` → ⋮ → **Xóa yêu cầu đăng** → "Bạn có chắc muốn xóa bài đăng không?" (Figma "3. Cửa sổ xóa bài đăng") → **Xóa**.
- **Kết quả:** bài bị xóa hẳn khỏi hàng đợi của GV (cả tệp đính kèm); người đăng thấy một dòng trong khối **Bài đã xóa** (B-10).
- **Code:** `features/management/components/posts-manager.tsx`, `api/problems.ts` (`deleteProblem`), `api/products.ts` (`deleteProduct`).

### 19.12 Chỉnh sửa bài đang Chờ duyệt
- ⋮ → **Chỉnh sửa** → form với dữ liệu cũ (`/forms/...?edit=<id>`) → sửa → **Lưu & gửi duyệt**. Kết quả: vẫn **Chờ duyệt**, giữ nguyên lần gửi.
- Hoặc từ trang chi tiết bài: nút **Chỉnh sửa** (U-20, xem 19.15).

### 19.13 Gửi duyệt lại
- **Bài bị từ chối, không cần sửa:** ⋮ → **Gửi duyệt lại** → **Chờ duyệt**, lần gửi +1, GV nhận thông báo (chỉ có khi GV tick "Cho phép tác giả chỉnh sửa và gửi duyệt lại").
- **Bài bị từ chối, cần sửa:** ⋮ → **Xem lý do từ chối** / **Chỉnh sửa & gửi lại** → sửa → **Lưu & gửi duyệt** → **Chờ duyệt**, lần gửi +1.
- **Bài đã ẩn:** ⋮ → **Hiển thị lại** → **Đã duyệt** ngay, không cần duyệt lại.
- Trang Duyệt bài: bài gửi lại có nhãn "lần N"; ô thống kê **Yêu cầu duyệt lại** đếm các bài này.

### 19.14 Xóa / ẩn bài đã đăng
- **Ai:** người quản lý bài, với bài **Đã duyệt / Đã ẩn / Từ chối**. ⋮ → **Xóa bài đăng** → xác nhận → **Xóa**: bài biến mất khỏi danh sách công khai, hồ sơ, trang quản lý (xóa mềm; kết nối của bài vẫn còn, B-11).
- **Ẩn:** ⋮ → **Ẩn bài đăng** → **Đã ẩn** (gỡ khỏi danh sách công khai, hiện lại được ở 19.13).

### 19.15 Chỉnh sửa bài đã đăng
- **Ai:** người quản lý bài, với bài **Đã duyệt**. ⋮ → **Chỉnh sửa (gửi duyệt lại)** → form báo trước "Bài đang công khai sẽ tạm ẩn cho tới khi được duyệt lại" → sửa → **Lưu & gửi duyệt**.
- **Kết quả:** **Chờ duyệt** (tạm rời danh sách công khai), lần gửi +1 (L-02); duyệt xong thì công khai lại với nội dung mới.
- **Từ trang chi tiết (U-20):** người quản lý bài mở `/problems/<id>` hoặc `/products/<id>` → **Chỉnh sửa** (bài bị từ chối: **Chỉnh sửa & gửi lại**; dưới nút có câu báo điều xảy ra khi lưu) → form `/forms/…?edit=<id>&from=<trang chi tiết>` → **Lưu & gửi duyệt** hoặc **Hủy** → quay về trang chi tiết. Áp dụng cho bài Đã duyệt, Đã ẩn, Chờ duyệt, Từ chối. Thành viên nhóm không phải trưởng nhóm thấy câu "Chỉ trưởng nhóm có thể chỉnh sửa bài đăng".

### 19.16 Duyệt bài
- **Ai:** GV và quản trị viên (quản trị viên có header riêng, thêm mục **Quản trị**; L-13). **Màn hình:** `/review` (Figma 16); header GV: Bài toán doanh nghiệp · Sản phẩm sinh viên · **Duyệt bài đăng**.
- **Các bước:** (1) mặc định tab **Chờ duyệt** (bài chờ xếp đầu); thống kê Bài chờ duyệt, Đã duyệt tuần này, Đã từ chối, Yêu cầu duyệt lại (đếm ở server, T-03; danh sách tải mọi bài chờ duyệt + 300 bài đã chốt gần nhất; tải lỗi thì hiện câu lỗi + **Thử lại**, S-08) → (2) bấm tiêu đề xem chi tiết (GV xem cả bài chưa công khai, có dải trạng thái phía trên) → (3) ⋮ → **Duyệt** → **Đã duyệt**, công khai; tác giả nhận "Bài đăng đã được duyệt" → (4) hoặc ⋮ → **Từ chối** → popup: Lý do từ chối*, Nhận xét và yêu cầu chỉnh sửa*, tick **Cho phép tác giả chỉnh sửa và gửi duyệt lại** → **Xác nhận từ chối** → tác giả nhận thông báo kèm lý do → (5) bài đã duyệt vẫn **Gỡ duyệt (từ chối)** được; bài đã từ chối **Duyệt lại** được (T-01) → (6) bài gửi duyệt lại báo cho mọi GV (T-02).
- **Báo cáo spam kết nối** (chỉ chế độ Supabase, B-08): người gửi ≥ 5 yêu cầu trong 10 phút bị đưa vào báo cáo; GV **Quét ngay**, **Không phải spam**, **Xác nhận spam** (cảnh báo người gửi). Code: `features/management/components/spam-reports.tsx`, `api/moderation.ts`.
- Ô tìm kiếm của trang dùng chung `search_tsv` nên tìm được cả theo tên chủ bài.
- **Code:** `features/management/components/review-view.tsx`, `api/posts.ts` (`approvePost`, `rejectPost`).

### 19.17 Các luồng phụ

| Luồng | Ai | Nơi | Ghi chú |
|---|---|---|---|
| Tạo nhóm | SV | `/groups` → **Tạo nhóm mới** | Nhập tên + mô tả ngay trong danh sách → **Tạo nhóm**; người tạo là trưởng nhóm |
| Mời thành viên | Trưởng nhóm | Popup Chi tiết nhóm → tab **Mời tham gia** | Tìm theo tên (không dấu), MSSV hoặc email đăng nhập (khớp chính xác) → **Mời**. Nhóm tối đa 10 người: thành viên + lời mời đang chờ đủ 10 thì nút **Mời** khóa và báo hết chỗ; nhận lời mời / vào bằng mã khi nhóm đã đủ 10 thì báo "Nhóm đã đủ 10 thành viên" (U-50; database chưa chặn); hoặc gửi liên kết `/groups/join?code=…` (T-08). **Thu hồi** lời mời đang chờ. Nút đang gửi bị khóa; kết quả và lỗi báo bằng thông báo nổi (S-07) |
| Nhận lời mời | SV | `/groups?tab=invites` | **Đồng ý** → thành viên; **Từ chối** → lời mời biến mất khỏi danh sách (L-31). Lời mời vừa bị thu hồi thì báo "Lời mời không còn hiệu lực" |
| Gắn sản phẩm vào nhóm | Trưởng nhóm | Popup Chi tiết nhóm → tab **Sản phẩm** | **Thêm** sản phẩm của thành viên vào nhóm: chỉ có ở chế độ dữ liệu mẫu. Chế độ Supabase danh sách trống, gọi thì báo "Sản phẩm đã thuộc nhóm đăng bài" (L-19 tạm hoãn; U-03 không cho đổi cá nhân ↔ nhóm) |
| Rời nhóm | Thành viên | Popup Chi tiết nhóm → ⋮ → **Rời nhóm** | Trưởng nhóm không rời được khi nhóm còn người khác: mục bị khóa, ghi "Chuyển quyền Trưởng nhóm ở tab Thành viên trước" (U-45); người cuối cùng rời thì nhóm giải tán (T-07) |
| Chuyển quyền, mời ra khỏi nhóm | Trưởng nhóm | Popup Chi tiết nhóm → tab **Thành viên** → ⋮ ở dòng thành viên | **Chuyển quyền Trưởng nhóm** (người cũ thành thành viên) hoặc **Mời ra khỏi nhóm**, đều có hộp xác nhận; nút khóa khi đang gửi, lỗi báo bằng thông báo nổi (U-45) |
| Bật / tắt liên kết mời | Trưởng nhóm | Popup Chi tiết nhóm → tab **Mời tham gia** | **Tắt** cạnh liên kết đang có; đang tắt thì **Bật liên kết** (mã mới). Thành viên chỉ thấy liên kết khi đang bật (U-45) |
| Chỉnh sửa hồ sơ | SV / DN | `/settings/student`, `/settings/company` | Đổi ảnh (≤ 1 MB; nút tải ảnh chưa có, T-05), thông tin, kỹ năng (thêm / xóa thẻ), thành tích, kinh nghiệm, đại diện kết nối. Thêm thành tích / hoạt động: bấm **+** ở cuối danh sách thì hiện dòng nhập thay chỗ nút; Enter hoặc bấm ra ngoài là thêm, Esc bỏ; xong thì nút **+** hiện lại (U-63) |
| Quản trị tài khoản (L-13) | Quản trị viên | `/admin` (header → **Quản trị**) | Danh sách tài khoản 20 dòng / trang, phân trang ở server: tab Tất cả / Đang hoạt động / Đã khóa / Chưa hoàn tất đăng ký, lọc vai trò, tìm theo tên / email / MSSV / tên DN, có hoặc không dấu (tự lọc khi ngừng gõ). ⋮ → **Khóa tài khoản** (xác nhận) / **Mở khóa**; **Đổi vai trò / sửa MSSV**: đổi giữa Sinh viên, Giảng viên, Quản trị viên (tài khoản DN không đổi vai trò được), sửa MSSV của SV. Không tự khóa hay tự hạ quyền chính mình. Tài khoản bị khóa đăng xuất ở mọi nơi (chế độ Supabase cần `SUPABASE_SECRET_KEY` để chặn cả phiên Auth). Code: `features/management/components/admin-accounts-view.tsx`, `api/admin.ts`, RPC `admin_list_accounts`, `admin_update_account` |
| Xem thông báo | Mọi vai trò đã đăng nhập | `/notifications` | Tab theo loại (khác nhau theo vai trò), nhóm Hôm nay / Tuần này / Trước đó. Bấm để đánh dấu đã đọc và mở trang liên quan: kết nối → trang Tiến trình kết nối, mở luôn popup (U-01); bài được duyệt / bị từ chối → trang chi tiết bài (U-02). Thông báo mới hiện ngay (Realtime) |
| Xem danh sách bài | Mọi người | `/problems`, `/products` | Ô tìm kiếm (có / không dấu) khớp tiêu đề, tóm tắt, tên chủ bài: tên DN với bài toán; tên nhóm, tên thành viên nhóm hoặc tên SV (sản phẩm cá nhân) với sản phẩm (U-07). Tự lọc khoảng 0,4 giây sau khi ngừng gõ, khớp theo đầu từ: gõ "h" đã ra các bài có từ bắt đầu bằng "h" (D-03). Bấm bất kỳ đâu trên thẻ để mở chi tiết (U-04); khách bấm thì hiện popup (dòng "Xem chi tiết bài"). Bài toán hết hạn vẫn mở xem được (U-05). Lĩnh vực và Công nghệ (trước ghi "Kỹ năng", U-84) chọn nhiều giá trị (U-19), danh sách thả xuống có ô tìm kiếm ở đầu: gõ để lọc danh sách, mũi tên + Enter để tick (U-87); ô Công nghệ lọc theo "Công nghệ sử dụng" của sản phẩm và "Kỹ năng mong muốn" của bài toán. Dưới khung tìm kiếm: "Hiển thị a–b trên N bài đăng" và nút **Dạng thẻ / Dạng danh sách** (U-16). 12 bài mỗi trang, phân trang ở server; nhiều trang thì ô "…" (bấm để gõ số trang) hiện ở một hoặc hai bên, ví dụ `1 … 5 6 7 … 10` (dữ liệu mẫu: 11 trang bài toán, 10 trang sản phẩm; U-40); đọc lỗi thì báo lỗi + **Thử lại** (D-02). Không lọc gì và nền tảng mới lập / ít dữ liệu (cùng mức với trang chủ: bảng `Post` dưới 20 dòng, U-41) hoặc danh sách đang trống: khung mời dưới danh sách, chưa có bài thì thay ô "Không tìm thấy": DN **Đăng bài toán**, SV **Đăng sản phẩm**, khách **Đăng ký doanh nghiệp** (trang bài toán) / **Đăng ký sinh viên** (trang sản phẩm) + **Đăng nhập**; GV, admin không có (U-64) |
| Xem chi tiết bài | SV, DN, GV, quản trị viên (bài đã duyệt) | `/problems/[id]`, `/products/[id]` | **Khách (U-42):** bấm thẻ / link tới bài ở bất kỳ trang nào (danh sách, trang chủ, hồ sơ, trang nhóm…) thì ở lại trang, hiện popup "Đăng nhập để xem chi tiết": **Đăng nhập** → `/login?next=<bài>`, **Tạo tài khoản** → form đăng ký (bài toán: SV, sản phẩm: DN; đổi được) kèm `next`, **Để sau** → đóng; xong quay lại đúng bài. Mở link trực tiếp / tab mới thì về `/login?next=…`. Chỉ chặn ở giao diện. Bài Chờ duyệt / Từ chối / Đã ẩn chỉ người quản lý bài, tác giả và thành viên nhóm sở hữu sản phẩm, GV / admin, các bên của kết nối với bài xem được (giống policy `post_read`); người khác thấy "Không tìm thấy" (U-38). Dải trạng thái ở đầu trang; lý do từ chối chỉ người của bài và GV thấy. Bên của kết nối cũ thấy nút khóa "… chưa công khai" (không gửi kết nối mới); thành viên không phải trưởng nhóm thấy "Chỉ trưởng nhóm có thể chỉnh sửa bài đăng" |
| Theo dõi kết nối | SV / DN | `/connections` | 3 tab có số đếm (U-21): **Chờ phản hồi** (lọc Tất cả / Gửi tới bạn / Bạn đã gửi), **Đang triển khai**, **Đã kết thúc** (lọc Hoàn thành / Đã dừng: từ chối, đã rút, hết hạn, đã hủy). Mở trang thì tự chọn tab có việc cần làm |
| Tải tệp đính kèm | Người xem được bài | Trang chi tiết bài → khối **Tệp đính kèm** | **Tải xuống**; tệp không công khai thì khách thấy khóa + **Đăng nhập để xem** (U-22; từ U-42 khách không mở được trang chi tiết nên ô **Khách xem được** chỉ còn tác dụng ở database) |
| Xem trang chủ | Mọi người | `/` | **U-41**, đổi theo lượng dữ liệu của nền tảng = số dòng bảng `Post` (mọi loại bài, mọi trạng thái duyệt, không tính bài đã xóa mềm; ngưỡng `SystemSetting.home_few_posts`), cả hai chế độ đều tính từ dữ liệu (chế độ Supabase: RPC `home_overview`). **Nhiều** (từ 20 dòng): 4 con số (bài toán đang mở, sản phẩm đã duyệt, kết nối đã và đang thực hiện, số khoa có sản phẩm); DN đã hợp tác (DN có kết nối đã chấp nhận) chạy ngang từ 6 DN; dự án hoàn thành (kết nối hoàn thành 5 sao), cảm nhận dạng trình chiếu; thành tích chạy ngang; số sản phẩm theo khoa. Con số dài (từ 6 ký tự, vd 34.217) thì thu nhỏ cả 4 ô cho vừa. **Ít** (dưới 20 dòng): 3 cam kết thay cho con số; ngay dưới phần đầu là 3 khối giới thiệu ảnh + nội dung (U-43) rồi tới **Cách hoạt động**; dưới 6 DN thì logo đứng yên căn giữa; 1–2 dự án / cảm nhận xếp lưới (1 mục: thẻ ngang rộng cả hàng), dưới 4 thành tích xếp lưới; khoa chưa có sản phẩm ghi "Chưa có sản phẩm". **Mới lập** (chưa có dòng nào): như Ít, thêm: ẩn dự án, cảm nhận, thành tích; thẻ "Trở thành doanh nghiệp đồng hành đầu tiên"; thẻ khoa bỏ số. Bài toán / Sản phẩm mới: có mấy hiện mấy, trống thì nút theo vai trò (DN **Đăng bài toán đầu tiên**, SV **Đăng sản phẩm đầu tiên**, khách **Đăng ký …**). Thử: thanh dev → **Dữ liệu: Nhiều · Ít · Mới lập** |
| Kéo, vuốt khối có nút ‹ › | Mọi người | Trang chủ (hàng thẻ chạy ngang, ảnh chạy đầu trang), hồ sơ nhóm (thẻ thành viên) | Giữ chuột kéo (máy tính) hoặc vuốt (điện thoại) thay cho bấm ‹ ›: hàng thẻ đi theo tay rồi dừng ở thẻ kế tiếp; khối chia trang sang trang khi kéo quá 40 px. Kéo xong thả chuột không mở thẻ; vuốt dọc vẫn cuộn trang (U-48) |
| Đổi giao diện sáng / tối | Mọi người | Nút gạt mặt trời / mặt trăng cạnh avatar (dưới 1024 px: trong menu ☰, U-45) | Nhớ trong trình duyệt (U-18) |
| Popup, menu, phím tắt | Mọi người | Mọi popup / menu thả xuống / menu ☰ | **Esc** chỉ đóng lớp trên cùng (vd hộp xác nhận trên popup, menu ⋮ trong popup); khi có popup thì trang không cuộn, **Tab** chỉ chạy trong popup trên cùng, đóng thì về lại nút đã mở (U-45). Đầu trang dưới 1024 px gom điều hướng vào nút ☰ |
| Xem hồ sơ người khác | Mọi người | `/profiles/student/[id]`, `/profiles/company/[id]`, `/groups/[id]` | Khách không thấy thông tin liên hệ. Hồ sơ của mình có thêm nút Thêm bài / Chỉnh sửa hồ sơ; hồ sơ SV liệt kê cả sản phẩm cá nhân. Tab Giới thiệu / Sản phẩm (DN: Bài toán) đổi ngay trong trang, địa chỉ không đổi; link cũ `…/products`, `…/problems` chuyển về trang hồ sơ (U-34). Gạch chân trượt mượt sang tab mới, ô tìm kiếm giữ chỗ cả ở tab Giới thiệu nên tab không lệch (U-61, U-72). Hồ sơ SV có thêm tab **Kết nối đã hoàn thành** (kết nối cá nhân + của các nhóm đang tham gia), hồ sơ nhóm có khối cùng tên dưới danh sách sản phẩm: bài toán / sản phẩm, DN, ngày hoàn thành, kết quả, số sao (U-52; chế độ Supabase tạm chỉ thấy kết nối mình tham gia). Vào hồ sơ DN: thẻ **Doanh nghiệp đăng bài** → **Xem hồ sơ doanh nghiệp** ở trang chi tiết bài toán, tên DN ở đầu trang chi tiết bài toán hoặc trong popup chi tiết kết nối (U-49) |
| Hướng dẫn | Mọi người | `/guides/*` (nội dung ở `src/constants/legal.ts`) | Bước "chọn nhóm thực hiện" thay cho "Thêm thành viên nhóm"; hướng dẫn tìm theo tên bài toán / DN, tên sản phẩm / nhóm / SV. Mục lục bên trái (cả `/privacy`, `/terms`): bấm mục thì cuộn mượt tới mục, mục đang đọc tự đánh dấu khi cuộn (U-36) |
| Chờ tải, mạng yếu, ảnh lỗi | Mọi người | Mọi trang đọc dữ liệu | Trong lúc tải hiện khung chờ đúng hình dạng nội dung, có vệt sáng chạy qua; bấm sang trang chi tiết / hồ sơ / nhóm thì khung chờ hiện ngay. Chờ quá 6 giây: "Mạng chậm, vẫn đang tải…"; mất mạng: "Mất kết nối mạng…", có mạng lại thì tự đọc lại dữ liệu. Ảnh lỗi: ảnh mặc định, rồi biểu tượng + tên ảnh; ảnh đại diện: chữ viết tắt; logo khoa: mã khoa (U-39) |
