# UCAI – Ghi chú cho nhóm backend

UCAI là trợ lý AI tự viết **Mô tả tóm tắt** trong form đăng bài toán (doanh nghiệp) và đăng sản phẩm (sinh viên).

## Hiện trạng

| Phần                                                                                       | Ở đâu                                                                   | Ai lo                 |
| ------------------------------------------------------------------------------------------ | ----------------------------------------------------------------------- | --------------------- |
| Giao diện: lớp mờ "UCAI đang tóm tắt", xoá nội dung cũ, chữ chạy ra dần, nút "Tóm tắt lại" | `src/features/management/components/ucai-summary-field.tsx`             | Frontend (giữ nguyên) |
| API tạm gọi AI                                                                             | `src/app/api/ai/summarize/route.ts` (Route Handler của Next.js)         | **Backend tiếp quản** |
| Cấu hình                                                                                   | `.env.example` → `.env.local` (`AI_BASE_URL`, `AI_API_KEY`, `AI_MODEL`) | Backend               |

API tạm dùng chuẩn **OpenAI-compatible chat completions**, mặc định trỏ tới Gemini. Chưa có `AI_API_KEY` thì chạy chế độ giả lập: lấy câu đầu của mô tả, không gọi AI.

## Hợp đồng API (giữ đúng để frontend không phải sửa)

```
POST /api/ai/summarize
Content-Type: application/json

{ "text": "<mô tả đầy đủ>", "kind": "problem" | "product" }
```

| Trường hợp                         | Trả về                                                                                                                 |
| ---------------------------------- | ---------------------------------------------------------------------------------------------------------------------- |
| Thành công                         | `200`, `Content-Type: text/plain; charset=utf-8`, **stream** từng đoạn chữ của bản tóm tắt (không bọc JSON, không SSE) |
| Dữ liệu sai hoặc `text` < 20 ký tự | `400` + JSON `{ "error": "<thông báo tiếng Việt>" }`                                                                   |
| AI quá tải (429 từ nhà cung cấp)   | `429` + JSON `{ "error": "UCAI đang quá tải, thử lại sau ít phút." }`                                                  |
| Lỗi khác                           | `5xx` + JSON `{ "error": "<thông báo tiếng Việt>" }`                                                                   |

Frontend hiện chuỗi `error` cho người dùng, nên viết bằng tiếng Việt, ngắn gọn.

Yêu cầu nội dung: 1 câu tiếng Việt, tối đa ~160 ký tự, không xuống dòng, không dấu ngoặc kép. Prompt mẫu nằm trong `SYSTEM_PROMPT` của `route.ts`.

## Hai cách ghép

**Cách 1 – Backend làm API riêng (khuyên dùng)**

1. Làm endpoint đúng hợp đồng trên trong backend.
2. Sửa đường dẫn trong hàm `streamSummary()` của `ucai-summary-field.tsx` (hiện là `/api/ai/summarize`) sang địa chỉ backend. Nếu khác domain, bật CORS và gửi kèm cookie / token đăng nhập.
3. Xoá `src/app/api/ai/summarize/route.ts` và 3 biến `AI_*` trong `.env.example` của frontend.

**Cách 2 – Giữ Route Handler trong Next.js**

Được, nhưng phải bổ sung các mục ở phần dưới ngay trong `route.ts`.

## Việc bắt buộc trước khi chạy thật

- **Kiểm tra đăng nhập**: chỉ sinh viên / doanh nghiệp đã đăng nhập mới được gọi. Bản tạm hiện **chưa kiểm tra**, ai biết đường dẫn cũng gọi được và tiêu hạn mức AI.
- **Giới hạn số lần gọi** theo tài khoản (ví dụ 10 lần / phút) và giới hạn độ dài đầu vào (bản tạm cắt ở 6000 ký tự).
- **Khoá API chỉ nằm ở server** (biến môi trường của máy chủ, secret manager). Không đưa vào code, không commit `.env.local`, không gửi xuống trình duyệt.
- Đặt thời gian chờ khi gọi nhà cung cấp AI (bản tạm: 20 giây), lỗi thì trả JSON `{ error }` như trên.
- Tuỳ chọn: ghi log số lần gọi / chi phí, lưu bản tóm tắt cuối cùng cùng bài đăng (trường `summary`).

## Thử nhanh

```bash
curl -N -X POST http://localhost:3000/api/ai/summarize \
  -H "Content-Type: application/json" \
  -d '{"text":"Doanh nghiệp cần một hệ thống gợi ý sản phẩm dựa trên lịch sử mua hàng và hành vi xem.","kind":"problem"}'
```

Header `X-UCAI-Mode: mock` nghĩa là đang chạy giả lập, `ai` là đã gọi AI thật.
