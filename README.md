# UIT Connect – Frontend

Nền tảng kết nối doanh nghiệp và sinh viên Trường Đại học Công nghệ Thông tin – ĐHQG-HCM.
Giao diện dựng theo Figma **UIT Connect — UI Mockups**, dùng **Next.js 16 (App Router) + TypeScript + Tailwind CSS v4**.

> Hiện chỉ có **frontend**. Dữ liệu là dữ liệu giả (mock) chạy trong trình duyệt, nên mọi luồng đều bấm thử được mà chưa cần backend.
> Thư mục `database/` và `src/api/` để sẵn cho nhóm backend.

---

## 1. Cài đặt và chạy

Yêu cầu: **Node.js 20.9 trở lên** (khuyên dùng Node 22), npm 10.

```bash
npm install        # cài thư viện (lần đầu)
npm run dev        # chạy chế độ phát triển -> https://localhost:3000 (HTTPS tự ký, lần đầu trình duyệt hỏi tin cậy chứng chỉ)
```

Các lệnh khác:

| Lệnh             | Tác dụng                                                   |
| ---------------- | ---------------------------------------------------------- |
| `npm run dev`    | Chạy dev, tự tải lại khi sửa code                          |
| `npm run build`  | Build bản production (kiểm tra lỗi trước khi nộp / deploy) |
| `npm run start`  | Chạy bản đã build (sau `npm run build`)                    |
| `npm run lint`   | Kiểm tra lỗi TypeScript (`tsc --noEmit`)                   |
| `npm run format` | Định dạng lại code bằng Prettier                           |

Font Inter và Plus Jakarta Sans được cài qua npm (`@fontsource-variable/...`), không cần mạng khi build.

### UCAI – tóm tắt bằng AI (tuỳ chọn)

Ô **Mô tả tóm tắt** trong form đăng bài toán / sản phẩm được UCAI viết tự động sau khi nhập xong phần mô tả, hoặc từ **tệp PDF đính kèm** (nút **Từ tệp PDF**; trình duyệt rút chữ của tệp, tệp không gửi đi đâu).
Mọi cách chạy đều **miễn phí**. Không cấu hình gì thì UCAI **tóm tắt trích câu** ngay trên server (chọn câu tiêu biểu nhất, không gọi mô hình AI); mô hình lỗi hay hết hạn mức cũng tự quay về cách này.

Muốn dùng mô hình AI, chép `.env.example` thành `.env.local` (`copy .env.example .env.local` trên PowerShell) rồi chọn một trong hai:

| Cách | Điền vào `.env.local` |
| --- | --- |
| Mô hình mã nguồn mở chạy trên máy (khuyên dùng, không cần khóa, không giới hạn) | Cài [Ollama](https://ollama.com), chạy `ollama pull qwen2.5:7b` (máy yếu: `qwen2.5:3b`); điền `AI_BASE_URL=http://127.0.0.1:11434/v1/`, `AI_MODEL=qwen2.5:7b`, để trống `AI_API_KEY` |
| Gói miễn phí của dịch vụ đám mây (có giới hạn số lần gọi) | `AI_API_KEY` lấy tại https://aistudio.google.com/apikey, `AI_MODEL` là model đang có trên AI Studio (ví dụ `gemini-3.5-flash-lite`; `gemini-2.5-flash` đã ngừng), để trống `AI_BASE_URL` (mặc định Gemini). Groq, OpenRouter: đổi `AI_BASE_URL` |

`AI_TIMEOUT_MS` (tùy chọn, mặc định 20000): tăng lên (vd 60000) nếu mô hình chạy bằng CPU.
Chạy lại `npm run dev`. Khoá chỉ nằm phía server (`src/app/api/ai/summarize/route.ts`), trình duyệt không thấy.
**Không commit `.env.local`** (đã có trong `.gitignore`). Kiểm thử UCAI: `npm run test:ucai`. Phân tích khả thi hai cách (mô hình miễn phí / tự fine-tune mô hình nhỏ): [docs/NGHIEP-VU.md](docs/NGHIEP-VU.md) mục 18.5.

> **Nhóm backend:** API AI hiện là bản tạm. Hợp đồng API và các việc cần làm khi ghép backend: **[docs/NGHIEP-VU.md](docs/NGHIEP-VU.md) mục 18**.

### Ảnh trang chủ

- Logo đối tác: đặt file vào `public/images/partners/` đúng tên `fpt.png, vng.png, tma.png, kms.png, mbbank.png, zalo.png, momo.png, viettel.png` (khai báo trong `src/constants/home.ts`). Thiếu file nào thì hiện chữ viết tắt thay thế.
- Ảnh slider: `public/images/hero/photo-1.webp … photo-5.webp`, đổi đường dẫn trong `HERO_SLIDES` (`src/constants/home.ts`) nếu dùng ảnh khác.

---

## 2. Kiểm thử giao diện

### Tài khoản test

Mật khẩu chung: **`12345678`**

| Vai trò      | Email                    | Tên hiển thị                                    |
| ------------ | ------------------------ | ----------------------------------------------- |
| Sinh viên    | `24521981@gm.uit.edu.vn` | Nghiêm Thúy Hoài (Trưởng nhóm NestTech, EduBot) |
| Sinh viên    | `s-van@gm.uit.edu.vn`    | Nguyễn Thị Vân                                  |
| Sinh viên    | `s-huy@gm.uit.edu.vn`    | Trần Gia Huy                                    |
| Doanh nghiệp | `quan.tran@fsoft.com.vn` | FPT Software                                    |
| Doanh nghiệp | `contact@tma.vn`         | TMA Solutions                                   |
| Giảng viên   | `hoangltb@uit.edu.vn`    | TS. Lê Thiên Bảo Hoàng                          |

### Thanh đổi vai trò (chỉ khi `npm run dev` và chưa cấu hình Supabase)

Góc **dưới bên trái** có nút đen ghi vai trò hiện tại (Khách / Sinh viên / Doanh nghiệp / Giảng viên). Bấm vào để:

- **Đăng nhập nhanh** bằng bất kỳ tài khoản test nào (không cần gõ mật khẩu).
- **Làm khách**: đăng xuất.
- **Khôi phục dữ liệu mẫu**: xoá mọi thay đổi đã bấm thử, quay về dữ liệu ban đầu.
- **Dữ liệu: Nhiều · Ít · Mới lập**: đổi bộ dữ liệu mẫu để xem trang chủ, danh sách khi nền tảng đã chạy lâu / còn ít bài / vừa lập (chỉ có tài khoản test). Đổi bộ thì mất các thay đổi đã bấm thử.

Thanh này **không xuất hiện** trong bản `npm run build`.

### Dữ liệu được lưu ở đâu?

Mọi thay đổi (đăng bài, kết nối, duyệt bài, tạo nhóm…) được lưu vào **localStorage** của trình duyệt, F5 không mất.
Muốn làm lại từ đầu: bấm **Khôi phục dữ liệu mẫu**, hoặc xoá localStorage của `localhost:3000`.

### Nối với backend Supabase

Điền `NEXT_PUBLIC_SUPABASE_URL` và `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` vào `.env.local` (mẫu: `.env.example`, để trống giá trị trong file mẫu) rồi chạy lại `npm run dev`: giao diện đọc / ghi dữ liệu thật qua lớp nối (`CLAUDE.md` mục 7), đăng nhập bằng tài khoản Supabase. Với project Supabase thật, chạy migration và bật hook **trước** khi điền `.env.local` (thứ tự ở `docs/MOI-TRUONG.md` mục 4). Dữ liệu mock cho Supabase local: `docs/MOI-TRUONG.md` mục 6.
Mỗi trình duyệt / cửa sổ ẩn danh có dữ liệu riêng → mở 2 trình duyệt để thử 2 vai trò cùng lúc **không** đồng bộ; hãy dùng thanh đổi vai trò trên cùng một trình duyệt.

### Kịch bản thử nhanh (5 phút)

1. **Khách** mở `/` → bấm **Bài toán doanh nghiệp** → bấm 1 bài → popup "Đăng nhập để xem chi tiết" (**Đăng nhập** xong quay lại đúng bài).
2. Đổi sang **Sinh viên (Hoài)** → mở bài toán "Phát triển nền tảng quản lý dự án Agile" → **Tạo kết nối bài toán** → chọn nhóm → gửi.
3. Đổi sang **Doanh nghiệp (FPT)** → **Tiến trình kết nối** → tab Lời mời → mở yêu cầu vừa gửi → **Chấp nhận** → **Phê duyệt**.
4. Đổi lại **Sinh viên** → mở kết nối → bấm báo tiến độ tới 100% → **Hoàn tất giai đoạn thực hiện**.
5. Đổi sang **Doanh nghiệp** → **Hoàn tất** → chấm điểm → **Kết thúc**.
6. **Sinh viên** → avatar → **Quản lý bài đăng** → **Thêm sản phẩm mới** → đăng → trạng thái Chờ duyệt.
7. Đổi sang **Giảng viên** → **Duyệt bài đăng** → ⋮ → **Duyệt** (hoặc **Từ chối** kèm lý do).
8. **Sinh viên** → **Thông báo** xem kết quả.

Chi tiết từng luồng (16 luồng + luồng phụ): **[docs/LUONG-CHUC-NANG.md](docs/LUONG-CHUC-NANG.md)**; bảng phân quyền route: [docs/NGHIEP-VU.md](docs/NGHIEP-VU.md) mục 12.6.

---

## 3. Cấu trúc thư mục

```
uit-connect/
├── public/                     logo, icon, ảnh tĩnh
├── src/
│   ├── app/                    route (mỗi thư mục = 1 trang, page.tsx là trang hiển thị)
│   │   ├── layout.tsx          layout gốc: font, CSS, phiên đăng nhập
│   │   ├── globals.css         biến thiết kế (màu, cỡ chữ, bo góc...) dùng chung
│   │   ├── (home)/ (auth)/ (marketplace)/ (profiles)/ (groups)/
│   │   ├── (management)/ (connections)/ (forms)/
│   │   └── notifications/ guides/ privacy/ terms/
│   ├── proxy.ts                chặn route theo vai trò (Next 16 đổi middleware.ts -> proxy.ts)
│   ├── components/
│   │   ├── ui/                 component giao diện dùng chung (button, input, card, modal...)
│   │   └── shared/             khung trang: header theo vai trò, footer, site-shell, providers...
│   ├── features/               component theo nghiệp vụ (auth, marketplace, profiles, groups,
│   │                           connections, management, notifications, home)
│   ├── api/                    hàm lấy / ghi dữ liệu  ← NHÓM BACKEND THAY Ở ĐÂY
│   │   └── mock/               dữ liệu giả (seed.ts) + "database" trong trình duyệt (db.ts)
│   ├── hooks/                  useApi, useAction, useSession...
│   ├── lib/                    định dạng ngày, phân trang, kiểm tra form, cookie phiên
│   ├── types/                  kiểu dữ liệu TypeScript dùng chung
│   └── constants/              roles.ts (PHÂN QUYỀN), options, nội dung trang chủ, pháp lý...
├── database/                   (để trống cho nhóm backend)
├── design/                     tài liệu thiết kế
└── docs/                       chi tiết của CLAUDE.md: MOI-TRUONG, NGHIEP-VU, LUONG-CHUC-NANG, TRANG-THAI
```

### Quy ước khi code tiếp

- **Phân quyền chỉ sửa ở `src/constants/roles.ts`**: menu header, popup tài khoản, route được vào, nút hành động (`can(role, 'createProblem')`…). Không viết `if (role === ...)` rải rác trong trang.
- **Màu, cỡ chữ, bo góc** dùng token trong `globals.css` (`text-body`, `bg-brand`, `rounded-card`…), không viết `text-[13px]` nếu đã có token.
- `page.tsx` chỉ gọi component trong `features/`; logic và giao diện nằm trong `features/` và `components/`.
- Popup, dropdown, loading, empty state xử lý trong component, không tạo route riêng.
- Component dùng chung ở `components/ui`, component riêng một nghiệp vụ ở `features/<nghiệp vụ>/components`.

---

## 4. Ghép backend

Toàn bộ dữ liệu đi qua các hàm trong `src/api/*.ts` (`listProblems`, `createProblemConnection`, `approvePost`…). Mỗi hàm đã trả về `Promise`, nên khi có backend:

1. Giữ nguyên tên hàm và kiểu trả về (xem `src/types/index.ts`), thay phần thân bằng `fetch()` tới API thật.
2. Xoá `src/api/mock/` và nút "Khôi phục dữ liệu mẫu" trong `components/shared/dev-role-switcher`.
3. Phiên đăng nhập: thay cookie giả trong `src/lib/session.ts` bằng cookie httpOnly do server cấp; `proxy.ts` chỉ cần đọc vai trò từ token.
4. UCAI (tóm tắt bằng AI): làm theo [docs/NGHIEP-VU.md](docs/NGHIEP-VU.md) mục 18.
5. Các hàm có hậu tố `Sync` (ví dụ `getStudentSync`) đang đọc thẳng dữ liệu giả để hiển thị nhanh; khi có backend nên chuyển sang dùng `useApi` hoặc trả kèm trong dữ liệu của trang.

Component không gọi `fetch` trực tiếp, nên đổi backend không phải sửa giao diện.
