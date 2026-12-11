/**
 * Chế độ chạy của frontend:
 * - Có NEXT_PUBLIC_SUPABASE_URL + NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY (.env.local) -> BACKEND: src/api/*.ts gọi Supabase
 *   qua lớp nối (src/app/api/bridge + src/server/bridge/actions.ts).
 * - Chưa có -> dữ liệu giả trong trình duyệt (src/api/mock), như trước.
 * Next.js thay giá trị biến NEXT_PUBLIC_* lúc build nên hằng số này dùng được ở cả server lẫn trình duyệt.
 */
export const BACKEND = Boolean(process.env.NEXT_PUBLIC_SUPABASE_URL && process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY)
