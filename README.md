# UIT Connect

Nền tảng kết nối bài toán của doanh nghiệp với project / product / paper của sinh viên Trường Đại học Công nghệ Thông tin – ĐHQG-HCM; giảng viên duyệt bài đăng.

Công nghệ: Next.js 16, React 19, TypeScript, Tailwind CSS v4, Supabase.

## Link production

-

## Tài khoản demo

| Vai trò | Email | Mật khẩu |
| --- | --- | --- |
| Sinh viên | | |
| Doanh nghiệp | | |
| Giảng viên | | |
| Quản trị viên | | |

## Cài đặt và chạy

Yêu cầu: **Node.js 20.9 trở lên** (khuyên dùng Node 22), npm 10.

```bash
npm install        # cài thư viện (lần đầu)
npm run dev        # chạy chế độ phát triển -> https://localhost:3000
```

Lần đầu mở trang, trình duyệt hỏi tin cậy chứng chỉ HTTPS tự ký: chọn tiếp tục.

Chưa cấu hình gì thì web chạy bằng **dữ liệu mẫu** trong trình duyệt; góc dưới bên trái có thanh đổi vai trò để đăng nhập nhanh.

Bản production:

```bash
npm run build
npm run start
```

### Nối với Supabase (tùy chọn)

1. Chép `.env.example` thành `.env.local` (PowerShell: `copy .env.example .env.local`).
2. Điền `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` (và các biến khác nếu cần).
3. Chạy lại `npm run dev`.

**Không commit `.env.local`.** Cài Supabase local / project thật, chạy migration, kiểm thử: [docs/MOI-TRUONG.md](docs/MOI-TRUONG.md). Quy tắc làm việc với repo: [CLAUDE.md](CLAUDE.md).
