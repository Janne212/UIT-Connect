# Những thay đổi so với Figma và cây thư mục ban đầu

File này ghi lại mọi chỗ code **khác** Figma hoặc cây thư mục đã thống nhất, để nhóm duyệt.

## 1. Thay đổi cây thư mục

| Ban đầu | Hiện tại | Lý do |
|---|---|---|
| `profiles/student/page.tsx`, `introduction/`, `products/` | `profiles/student/page.tsx` (chuyển về hồ sơ của mình) + `profiles/student/[id]/page.tsx` (tab Giới thiệu) + `[id]/products/page.tsx` (tab Sản phẩm) | Phải xem được hồ sơ **người khác** (bấm tác giả ở trang chi tiết sản phẩm). Mỗi tab là 1 route nên chia sẻ link thẳng tới tab được. |
| `profiles/company/page.tsx` | Như trên: `profiles/company/[id]` + `[id]/problems` | Bấm tên doanh nghiệp ở trang chi tiết bài toán. |
| — | `components/ui/modal/` (modal, confirm-dialog) | Khung chung cho ~15 popup trong Figma. |
| — | `components/ui/toast/`, `menu/`, `radio-card/`, `file-dropzone/`, `progress/`, `input/textarea.tsx`, `input/tag-input.tsx`, `button/link-button.tsx`, `content-card/content-card-shell.tsx` | Các mảnh giao diện Figma có nhưng cây chưa có. |
| — | `components/shared/site-header`, `site-footer`, `site-shell`, `providers`, `doc-page`, `reason-modal`, `dev-role-switcher` | Khung trang dùng chung. |
| — | `features/home/` | Các khối của trang chủ. |
| — | `src/proxy.ts` | Chặn route theo vai trò (Next 16 đổi tên `middleware.ts` thành `proxy.ts`). |
| `notifications/`, `guides/`, `privacy/`, `terms/` | Giữ nguyên vị trí, mỗi thư mục thêm `layout.tsx` 1 dòng | Để có header + footer. |
| `src/index.css` (bản Vite) | `src/app/globals.css` | Next.js đặt CSS chung trong `app/`. |

## 2. Component của 2 bạn đã được sửa thế nào

**Phần nhóm thứ hai** (`uit-connect-ui`): giữ làm gốc. Chỉ thêm `'use client'`, đổi `<a>` nội bộ sang `next/link`, thêm biến thể (`Button`: `xs`, `danger-outline`; `Avatar`: `xs`, `2xl`, tone `success`, `solid`), thêm icon. Header viết lại phần bên phải thành `rightSlot` để gắn popup tài khoản.

**Phần nhóm thứ nhất** (`components`): viết lại để
- dùng token cỡ chữ của Figma (trước dùng `text-[8px]`–`text-[11px]`, nhỏ hơn Figma);
- dùng lại `Avatar`, `Tag`, `StatusBadge`, `Button`, `Icon` thay vì vẽ lại;
- bỏ các hàm `...Examples()` đi kèm file.

| File cũ | Đã làm |
|---|---|
| `pagehero/section.tsx` (thực chất là thanh tab hồ sơ) | Chuyển thành `features/profiles/components/profile-tabs.tsx`; `pagehero/section.tsx` giờ là **tiêu đề trang + nút** (đúng tên) |
| `article-panel/guide.tsx` (thực chất là mục lục) | Chuyển thành `side-navi-panel/guide-navi-panel.tsx` (tự đánh dấu mục đang đọc khi cuộn); `article-panel/guide.tsx` giờ là nội dung bài hướng dẫn |
| `pagehero/media.tsx` (avatar tự vẽ) | Dùng `Avatar` cỡ `2xl`, thêm nút bút chì đổi ảnh |
| `pagehero/profile.tsx` | Dùng `ProfileMedia` + `card/profile-contact.tsx`, thêm chỗ cho nút của chủ hồ sơ |
| `content-card/challenge.tsx` | Tách khung chung `content-card-shell.tsx` (dùng chung với thẻ sản phẩm), thêm trạng thái Còn N ngày / Đã kết nối / Đã hết hạn |
| `cta-banner/join.tsx` | Nút hành động do trang truyền vào (khác nhau theo vai trò) |
| `owner-info/author-card.tsx`, `empty-state`, `accordion`, `activity-step-card`, `partner-logo-item`, `stats-grp/management`, `cta-banner/support`, `pagehero/detail`, `article-panel/detail-content` | Giữ ý tưởng, đổi sang token + component dùng chung |

## 3. Khác Figma về luồng / giao diện

| Chỗ | Figma | Code | Lý do |
|---|---|---|---|
| Nút "Thêm bài toán mới" ở trang Danh sách bài toán | Hiện cả khi đăng nhập SV | Chỉ DN thấy | SV không đăng bài toán |
| Kết nối theo nhóm (popup Chọn tư cách kết nối) | Chọn được cả nhóm mình là Thành viên | Chỉ chọn được nhóm mình là **Trưởng nhóm**, nhóm khác bị mờ | Tránh thành viên gửi yêu cầu thay cả nhóm |
| Giảng viên | Chỉ có header + trang Duyệt bài | Thêm popup tài khoản GV (Thông báo, Duyệt bài đăng, Đăng xuất) | Figma chưa có, đã chốt |
| Đăng ký | Không có GV | Giữ nguyên: GV chỉ đăng nhập | Đã chốt |
| Hủy kết nối | Popup lý do | Popup lý do → hộp xác nhận nhỏ "Bạn có chắc…" | Figma có cả 2 cửa sổ (13 và 4), ghép thành 2 bước |
| Tiến trình giai đoạn 2 | Nút "Hoàn tất giai đoạn 1" | SV báo tiến độ 25/50/75/100% rồi "Hoàn tất giai đoạn thực hiện"; DN thấy nút xám chờ | Figma ghi "sẽ thông báo khi đạt 25%, 50%, 75%" nhưng chưa rõ ai bấm |
| Tạo kết nối sản phẩm (DN) | Bấm là gửi | Thêm hộp xác nhận trước khi gửi | Tránh bấm nhầm |
| Form sản phẩm | Không có chọn nhóm | Thêm "Nhóm thực hiện" (chọn nhóm / tạo nhóm mới) | Sản phẩm cần gắn với nhóm để hiện trên Hồ sơ nhóm |
| Form bài toán / sản phẩm | Không có nút lưu nháp | Thêm **Lưu nháp** | Figma có cửa sổ "Bài đăng đã được lưu vào nháp" nhưng chưa có nút |
| Hướng dẫn SV | Thiếu "Bước 4", đánh số lệch | Đánh số lại 1→6 | Lỗi nội dung |
| Ảnh bìa bài đăng, logo đối tác | Ảnh thật | Nền màu + chữ viết tắt | Chưa có ảnh, chờ backend lưu ảnh |
| Đăng nhập Google / Apple | Có nút | Có nút, bấm báo "chờ backend" | Cần backend OAuth |

## 4. Token mới thêm vào `globals.css` (nhờ Nhung duyệt)

| Token | Giá trị | Dùng ở |
|---|---|---|
| `--color-info-soft` | `#d6f0fb` | Khung xanh ngọc "BÀI TOÁN / DOANH NGHIỆP / NHÓM" trong popup (Figma 13, 14, 15, 16) |
| `--color-info-softer` | `#eaf8fe` | Thẻ radio đang chọn trong popup |
| `--text-article` | 15px / 26px | Đoạn văn trang Hướng dẫn / Chính sách / Điều khoản (Figma dùng 15px) |
| `--text-display` | 36px / 44px | Tiêu đề trang Hướng dẫn (Figma 36px) |
| `--radius-modal` | 20px | Bo góc popup |
| `--shadow-modal` | `0 24px 64px rgba(15,23,42,.18)` | Bóng popup, thông báo nổi |
| `--animate-fade-in`, `--animate-pop-in`, `--animate-slide-up` | — | Hiệu ứng mở popup, menu, thông báo nổi |
| `.bg-cover-placeholder` | gradient xanh | Ảnh bìa mặc định trang chi tiết |

Ngoài ra: font chuyển từ `@import` Google Fonts sang gói `@fontsource-variable` (không cần mạng), và đã bỏ dòng "cần thêm token thì báo Nhung".
