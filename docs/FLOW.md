# Luồng của từng chức năng

> Ký hiệu vai trò: **SV** = Sinh viên, **DN** = Doanh nghiệp, **GV** = Giảng viên, **Khách** = chưa đăng nhập.
> Quyền theo vai trò khai báo ở một nơi duy nhất: `src/constants/roles.ts`. Route bị chặn ở `src/proxy.ts`.
> Hàm xử lý dữ liệu (giả lập, sau này thay bằng API thật) nằm trong `src/api/`.

## Trạng thái dùng chung

**Bài đăng** (bài toán của DN, sản phẩm của SV):

```
           đăng tải / sửa
 (mới) ─────────────────────▶ Chờ duyệt ──GV duyệt──▶ Đã duyệt (công khai) ◀──hiển thị lại── Đã ẩn
                                 │  ▲                        │  │                                 ▲
                         GV từ chối │ gửi lại / sửa           │  └───────────── chủ bài ẩn ───────┘
                                 ▼  │                        │
                               Từ chối ◀──── GV gỡ duyệt ────┘
          Sửa một bài Đã duyệt / Đã ẩn / Từ chối  ──▶ quay về Chờ duyệt
```

**Kết nối**:

```
 Chờ phản hồi ──bên nhận chấp nhận──▶ Đang triển khai ──DN hoàn tất──▶ Đã hoàn thành
   │      │                          (1 Chờ phê duyệt → 2 Thực hiện → 3 Kết thúc)
   │      └─bên nhận từ chối──▶ Đã từ chối            │
   └─bên gửi rút──▶ (bị xoá)                           └─một trong hai bên hủy──▶ Đã hủy
```

---

## 1. Đăng ký

- **Ai:** Khách. GV và quản trị viên **không** tự đăng ký (tài khoản do trường cấp).
- **Màn hình:** `/register/student`, `/register/company` (Figma 2, 3). Công tắc Sinh viên / Doanh nghiệp đổi giữa hai trang.
- **Các bước:**
  1. Chọn loại tài khoản.
  2. SV nhập: Họ và tên*, Email trường* (`@gm.uit.edu.vn` hoặc `@uit.edu.vn`), Khoa/Chuyên ngành*, Khóa, Số điện thoại, Mật khẩu* (≥ 8 ký tự).
     DN nhập: Tên doanh nghiệp*, Email*, Số điện thoại, Website, Mật khẩu*.
  3. Tick đồng ý Điều khoản dịch vụ và Chính sách quyền riêng tư (link mở tab mới).
  4. Bấm **Đăng ký**.
- **Kiểm tra:** thiếu trường bắt buộc, email sai định dạng, email đã tồn tại, mật khẩu < 8 ký tự, chưa tick đồng ý → báo lỗi ngay dưới ô.
- **Kết quả:** tạo tài khoản, tự đăng nhập, chuyển tới trang Chỉnh sửa hồ sơ (`/settings/student` hoặc `/settings/company`) để hoàn thiện hồ sơ.
- **Code:** `features/auth/components/register-form.tsx`, `api/auth.ts → registerStudent / registerCompany`.

## 2. Đăng nhập

- **Ai:** Khách (cả 3 vai trò dùng chung một form).
- **Màn hình:** `/login` (Figma 4).
- **Các bước:** nhập Email + Mật khẩu → (tuỳ chọn) Ghi nhớ đăng nhập → **Đăng nhập**.
- **Kết quả:**
  - Có `?next=` (bị chuyển tới từ trang cần đăng nhập) → quay lại đúng trang đó.
  - Không có → về trang chính của vai trò: SV `/problems`, DN `/products`, GV `/review`.
  - Ghi nhớ: giữ đăng nhập 30 ngày; bỏ tick: hết khi đóng trình duyệt.
- **Lỗi:** email chưa đăng ký, sai mật khẩu → báo dưới ô tương ứng.
- **Liên quan:** "Quên mật khẩu?" → `/forgot-password` (Figma 5): nhập email → báo đã gửi liên kết khôi phục (hiệu lực 15 phút).
  Nút Google / Apple: chờ backend.
- **Đang đăng nhập mà mở `/login`, `/register`** → tự chuyển về trang chính của vai trò.
- **Code:** `features/auth/components/login-form.tsx`, `hooks/use-session.tsx`, `proxy.ts`.

## 3. Đăng xuất

- **Ai:** SV, DN, GV.
- **Các bước:** bấm avatar trên header → popup tài khoản (Figma "1. Cửa sổ tài khoản") → **Đăng xuất** → hộp xác nhận "Bạn có chắc muốn đăng xuất không?" (Figma "2. Cửa sổ đăng xuất") → **Đăng xuất**.
- **Kết quả:** xoá phiên, tải lại về trang chủ với header của khách.
- **Code:** `features/auth/components/account-menu.tsx`.

## 4. Tạo yêu cầu kết nối

Có **hai chiều**:

**a) SV → bài toán của DN**

- **Điều kiện:** đăng nhập SV, bài toán đã duyệt, còn hạn, SV/nhóm chưa có yêu cầu đang mở cho bài toán này.
- **Các bước:** `/problems/[id]` (Figma 8) → **Tạo kết nối bài toán** → popup "Chọn tư cách kết nối":
  - **Kết nối cá nhân**, hoặc
  - **Kết nối theo nhóm** → chọn nhóm. _Chỉ Trưởng nhóm được đại diện nhóm_; nhóm mình chỉ là Thành viên bị mờ.
    → **Gửi yêu cầu kết nối**.
- **Kết quả:** thông báo nổi "Yêu cầu kết nối đã được gửi…", nút đổi thành **Đã gửi kết nối · Xem tiến trình**. DN nhận thông báo; yêu cầu nằm ở tab **Lời mời** của DN và tab **Yêu cầu** của SV.

**b) DN → sản phẩm của SV**

- **Điều kiện:** đăng nhập DN, sản phẩm đã duyệt, chưa có yêu cầu đang mở.
- **Các bước:** `/products/[id]` (Figma 9) → **Tạo kết nối sản phẩm** → xác nhận → gửi tới nhóm sở hữu sản phẩm.
- **Kết quả:** tương tự, mọi thành viên nhóm nhận thông báo.

- **Khách** thấy nút **Đăng nhập để kết nối**. **GV** và **chủ bài** không có nút kết nối (chủ bài thấy nút Quản lý bài đăng).
- **Code:** `features/marketplace/components/connect-problem-modal.tsx`, `product-detail-view.tsx`, `api/connections.ts → createProblemConnection / createProductConnection`.

## 5. Xóa yêu cầu kết nối

- **Ai:** bên **gửi** yêu cầu (người gửi hoặc Trưởng nhóm), khi yêu cầu còn **Chờ phản hồi**.
- **Các bước:** `/connections` → tab **Yêu cầu** → mở yêu cầu → **Rút yêu cầu** (hoặc ⋮ → Rút yêu cầu) → xác nhận.
- **Kết quả:** yêu cầu bị xoá, bên nhận được thông báo "Yêu cầu kết nối đã được rút". Có thể gửi lại yêu cầu mới.
- **Code:** `api/connections.ts → withdrawConnection`.

## 6. Chỉnh sửa nội dung yêu cầu kết nối

- **Ai:** bên gửi, khi yêu cầu còn **Chờ phản hồi**.
- **Các bước:** mở yêu cầu → ⋮ → **Chỉnh sửa yêu cầu** → sửa _Bối cảnh & Mục tiêu hợp tác_, _Đề xuất kỹ thuật & Proposal_, _Tài nguyên & Hỗ trợ_ → **Lưu thay đổi**.
- **Kết quả:** nội dung tab Mô tả được cập nhật. Sau khi bên nhận đã chấp nhận thì không sửa được nữa.
- **Code:** `features/connections/components/edit-request-modal.tsx`, `api/connections.ts → updateConnectionRequest`.

## 7. Hoàn thành kết nối

Kết nối đang triển khai đi qua 3 giai đoạn (tab **Tiến trình**, Figma 11):

| Giai đoạn        | Ai thao tác                                                                                  | Nút                                                                                 |
| ---------------- | -------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------- |
| 1. Chờ phê duyệt | DN                                                                                           | **Phê duyệt** proposal (→ giai đoạn 2) hoặc **Từ chối** (→ Đã từ chối, popup lý do) |
| 2. Thực hiện     | Chỉ **Trưởng nhóm** (kết nối của nhóm) hoặc chính sinh viên đó (kết nối cá nhân). DN chỉ xem | **Báo cáo đạt 25% / 50% / 75% / 100%** → **Hoàn tất giai đoạn thực hiện**           |
| 3. Kết thúc      | DN                                                                                           | **Hoàn tất** → popup "Hoàn thành kết nối" (Figma 14)                                |

- Bên còn lại thấy nút xám: "Chờ phê duyệt", "Chờ doanh nghiệp xác nhận hoàn tất". Ở giai đoạn 2: thành viên không phải trưởng nhóm thấy "Chờ trưởng nhóm cập nhật tiến độ"; DN thấy "Chờ nhóm sinh viên cập nhật tiến độ" (hoặc "Chờ sinh viên…" nếu là kết nối cá nhân).
- Quyền cập nhật tiến độ: `api/connections.ts → canReportProgress`.
- **Popup Hoàn thành kết nối:** Điểm đánh giá đối tác 1–5*, Tên sản phẩm bàn giao*, Kết quả đạt được, Nhận xét về nhóm → **Kết thúc**.
- **Kết quả:** trạng thái **Đã hoàn thành**, kết nối chuyển sang tab **Khác**, tab Mô tả hiện đánh giá; SV nhận thông báo kèm số sao.
- **Code:** `features/connections/components/connection-detail-modal.tsx`, `complete-connection-modal.tsx`, `api/connections.ts → approveProposal / reportProgress / completeConnection`.

## 8. Hủy kết nối

- **Ai:** DN hoặc SV (người gửi / Trưởng nhóm), khi kết nối **Đang triển khai**.
- **Các bước:** mở kết nối → ⋮ → **Hủy kết nối** → popup (Figma 13): chọn Lý do hủy*, Mô tả thêm*, Đính kèm biên bản/thỏa thuận dừng hợp tác* → **Xác nhận hủy kết nối** → hộp xác nhận "Bạn có chắc muốn hủy kết nối không?" (Figma "4. Cửa sổ hủy kết nối") → **Có**.
- **Kiểm tra:** thiếu lý do / mô tả / tệp → "Phải nhập lý do và đính kèm biên bản thì mới hủy được kết nối".
- **Kết quả:** trạng thái **Đã hủy**, lý do hiện trong tab Mô tả và Tiến trình, bên còn lại nhận thông báo.
- **Liên quan – Từ chối yêu cầu** (Figma 15): bên **nhận** yêu cầu bấm **Từ chối** → chọn lý do + mô tả → **Xác nhận từ chối**; bấm **Chấp nhận** để bắt đầu triển khai.
- **Code:** `components/shared/reason-modal/reason-modal.tsx`, `api/connections.ts → cancelConnection / rejectConnection / acceptConnection`.

## 9. Thêm project/product/paper

Add thành viên nhóm sv vào thông tin project/product/paper tương ứng

- **Ai:** SV.
- **Màn hình:** `/forms/product` (Figma 18). Vào từ nút **Thêm sản phẩm mới** ở trang Sản phẩm sinh viên, Hồ sơ sinh viên hoặc Quản lý bài đăng.
- **Các bước:**
  1. Chọn **Loại nội dung**: Project / Product / Paper.
  2. Tải tệp đính kèm (JPG, PNG, PDF, ≤ 10MB/tệp).
  3. Thông tin chung: Tiêu đề*, Mô tả sản phẩm*, Mô tả tóm tắt* (UCAI tự điền câu đầu của mô tả khi rời ô mô tả, sửa lại được), Kết quả nổi bật*, Lĩnh vực*, Công nghệ sử dụng*, Link demo/GitHub/bài báo, Giảng viên hướng dẫn.
  4. **Nhóm thực hiện**: chỉ chọn được nhóm mình là **Trưởng nhóm**. Chưa có nhóm thì form hiện thông báo kèm nút **Tạo nhóm**.
  5. **Đăng tải** (hoặc **Lưu nháp** → thông báo "Bài đăng đã được lưu vào nháp", mở lại form sẽ tự điền).
- **Kết quả:** sản phẩm ở trạng thái **Chờ duyệt**, hiện trong Quản lý bài đăng; tác giả là các thành viên hiện tại của nhóm (thêm thành viên thì làm ở trang **Nhóm**). Chỉ hiện công khai sau khi GV duyệt (luồng 16).
- **Code:** `features/management/components/product-form.tsx`, `api/products.ts → createProduct`.

## 10. Thêm bài toán/vấn đề của doanh nghiệp

- **Ai:** DN.
- **Màn hình:** `/forms/problem` (Figma 17). Vào từ **Thêm bài toán mới** ở trang Bài toán doanh nghiệp, Hồ sơ doanh nghiệp hoặc Quản lý bài đăng.
- **Các bước:** tải tệp → Tiêu đề*, Mô tả yêu cầu*, Mô tả tóm tắt* (UCAI) → Lĩnh vực*, Kỹ năng mong muốn* (ít nhất 1), Hình thức hợp tác*, Thời hạn* (sau hôm nay), Quyền lợi khi hợp tác* (mỗi dòng một quyền lợi, có sẵn mẫu), Kết quả mong đợi* (có sẵn mẫu), Quy mô nhóm → **Đăng tải** / **Lưu nháp**.
- **Kết quả:** bài toán **Chờ duyệt**; GV nhận trong hàng đợi duyệt.
- **Code:** `features/management/components/problem-form.tsx`, `api/problems.ts → createProblem`.

## 11. Xóa yêu cầu publish

- **Ai:** chủ bài (DN với bài toán, SV đứng tên với sản phẩm), khi bài **Chờ duyệt**.
- **Các bước:** `/manage/company-posts` hoặc `/manage/student-posts` → ⋮ ở dòng bài → **Xóa yêu cầu đăng** → "Bạn có chắc muốn xóa bài đăng không?" (Figma "3. Cửa sổ xóa bài đăng") → **Xóa**.
- **Kết quả:** bài bị xoá khỏi hàng đợi duyệt của GV.
- **Code:** `features/management/components/posts-manager.tsx`, `api/problems.ts → deleteProblem`, `api/products.ts → deleteProduct`.

## 12. Chỉnh sửa yêu cầu publish

- **Ai:** chủ bài, khi bài **Chờ duyệt**.
- **Các bước:** ⋮ → **Chỉnh sửa** → mở form với dữ liệu cũ (`/forms/...?edit=<id>`) → sửa → **Lưu & gửi duyệt**.
- **Kết quả:** vẫn **Chờ duyệt**, giữ nguyên lần gửi.

## 13. Publish lại

Có ba trường hợp:

- **Bài bị từ chối, không cần sửa:** ⋮ → **Gửi duyệt lại** → về **Chờ duyệt**, số lần gửi +1, GV nhận thông báo. (Chỉ có khi GV tick "Cho phép tác giả chỉnh sửa và gửi duyệt lại".)
- **Bài bị từ chối, cần sửa:** ⋮ → **Xem lý do từ chối** / **Chỉnh sửa & gửi lại** → sửa trong form → **Lưu & gửi duyệt** → **Chờ duyệt**, lần gửi +1.
- **Bài đã ẩn:** ⋮ → **Hiển thị lại** → **Đã duyệt** ngay, không cần duyệt lại (nội dung không đổi).
- Trên trang Duyệt bài, bài gửi lại có nhãn "lần N"; ô thống kê **Yêu cầu duyệt lại** đếm số bài này.

## 14. Xóa bài publish

- **Ai:** chủ bài, với bài **Đã duyệt / Đã ẩn / Từ chối**.
- **Các bước:** ⋮ → **Xóa bài đăng** → xác nhận → **Xóa**.
- **Kết quả:** bài biến mất khỏi danh sách công khai, hồ sơ và trang quản lý.
- **Liên quan – Ẩn bài:** ⋮ → **Ẩn bài đăng** → **Đã ẩn** (gỡ khỏi danh sách công khai nhưng không xoá, hiện lại được ở luồng 13).

## 15. Chỉnh sửa nội dung bài publish

- **Ai:** chủ bài, với bài **Đã duyệt**.
- **Các bước:** ⋮ → **Chỉnh sửa (gửi duyệt lại)** → form báo trước "Bài đang công khai sẽ tạm ẩn cho tới khi được duyệt lại" → sửa → **Lưu & gửi duyệt**.
- **Kết quả:** bài về **Chờ duyệt** (tạm rời danh sách công khai), số lần gửi +1. Duyệt xong thì công khai lại với nội dung mới.

## 16. Duyệt yêu cầu

- **Ai:** GV.
- **Màn hình:** `/review` (Figma 16). Header GV: Bài toán doanh nghiệp · Sản phẩm sinh viên · **Duyệt bài đăng**.
- **Các bước:**
  1. Mặc định mở tab **Chờ duyệt** (bài chờ duyệt xếp đầu). Thống kê: Bài chờ duyệt, Đã duyệt tuần này, Đã từ chối, Yêu cầu duyệt lại.
  2. Bấm tiêu đề để xem chi tiết bài (GV xem được cả bài chưa công khai, có dải trạng thái phía trên).
  3. ⋮ → **Duyệt** → bài **Đã duyệt**, hiện công khai; tác giả nhận thông báo "Bài đăng đã được duyệt".
  4. Hoặc ⋮ → **Từ chối** → popup (Figma 16): Lý do từ chối*, Nhận xét và yêu cầu chỉnh sửa*, tick **Cho phép tác giả chỉnh sửa và gửi duyệt lại** → **Xác nhận từ chối** → tác giả nhận thông báo kèm lý do.
  5. Bài đã duyệt vẫn có thể **Gỡ duyệt (từ chối)**; bài đã từ chối có thể **Duyệt lại**.
- **Code:** `features/management/components/review-view.tsx`, `api/posts.ts → approvePost / rejectPost`.

---

## Các luồng phụ khác

| Luồng                 | Ai          | Nơi                                                                | Ghi chú                                                                                                                   |
| --------------------- | ----------- | ------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------- |
| Tạo nhóm              | SV          | `/groups` → **Tạo nhóm mới**                                       | Nhập tên + mô tả ngay trong danh sách → **Tạo nhóm**. Người tạo là Trưởng nhóm.                                           |
| Mời thành viên        | Trưởng nhóm | Popup Chi tiết nhóm → tab **Mời tham gia**                         | Tìm theo tên/email → **Mời**; hoặc gửi liên kết mời. **Thu hồi** lời mời đang chờ.                                        |
| Nhận lời mời          | SV          | `/groups?tab=invites`                                              | **Đồng ý** → thành viên; **Từ chối** → xoá lời mời.                                                                       |
| Gắn sản phẩm vào nhóm | Trưởng nhóm | Popup Chi tiết nhóm → tab **Sản phẩm**                             | **Thêm** sản phẩm của thành viên vào nhóm.                                                                                |
| Rời nhóm              | Thành viên  | Popup Chi tiết nhóm → ⋮ → **Rời nhóm**                             | Trưởng nhóm không rời được khi nhóm còn người khác.                                                                       |
| Chỉnh sửa hồ sơ       | SV / DN     | `/settings/student`, `/settings/company`                           | Đổi ảnh (≤ 1MB), thông tin, kỹ năng (thêm/xoá thẻ), thành tích, kinh nghiệm, đại diện kết nối.                            |
| Xem thông báo         | Cả 3        | `/notifications`                                                   | Tab theo loại (khác nhau theo vai trò), nhóm Hôm nay / Tuần này / Trước đó. Bấm để đánh dấu đã đọc và mở trang liên quan. |
| Xem hồ sơ người khác  | Mọi người   | `/profiles/student/[id]`, `/profiles/company/[id]`, `/groups/[id]` | Hồ sơ của mình có thêm nút Thêm bài / Chỉnh sửa hồ sơ.                                                                    |

## Bảng phân quyền route

| Route                                                                                          |  Khách  |      SV       |      DN       |      GV       |
| ---------------------------------------------------------------------------------------------- | :-----: | :-----------: | :-----------: | :-----------: |
| `/`, `/problems`, `/products` và trang chi tiết                                                |    ✓    |       ✓       |       ✓       |       ✓       |
| `/profiles/*/[id]`, `/groups/[id]`, `/guides/*`, `/privacy`, `/terms`                          |    ✓    |       ✓       |       ✓       |       ✓       |
| `/login`, `/register/*`, `/forgot-password`                                                    |    ✓    | → trang chính | → trang chính | → trang chính |
| `/profiles/student`, `/groups`, `/forms/product`, `/manage/student-posts`, `/settings/student` | → login |       ✓       | → `/products` |  → `/review`  |
| `/profiles/company`, `/forms/problem`, `/manage/company-posts`, `/settings/company`            | → login | → `/problems` |       ✓       |  → `/review`  |
| `/connections`                                                                                 | → login |       ✓       |       ✓       |  → `/review`  |
| `/review`                                                                                      | → login | → `/problems` | → `/products` |       ✓       |
| `/notifications`                                                                               | → login |       ✓       |       ✓       |       ✓       |
