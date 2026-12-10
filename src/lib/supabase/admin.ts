import 'server-only';
import { createClient } from '@supabase/supabase-js';
import type { Database } from '@/types/database';

// Client bằng secret key, BỎ QUA RLS. Chỉ dùng phía server sau khi đã requireUser(v, 'admin')
// (trang quản trị) hoặc trong dispatcher email có CRON_SECRET. Không import vào Client Component.
// C-06: src/lib/mail/connection-mail.ts (email của thao tác kết nối): chỉ cho các email mà người gọi đã tạo và đọc
// được qua RLS bằng client mang phiên của họ; secret key chỉ để tra địa chỉ email người nhận và ghi trạng thái gửi,
// không trả gì về trình duyệt.
// L-13: adminUpdateAccountAction dùng để khóa / mở khóa ở Supabase Auth khi có SUPABASE_SECRET_KEY.
export function createAdminClient() {
  const key = process.env.SUPABASE_SECRET_KEY;
  if (!key) throw new Error('Thiếu biến môi trường SUPABASE_SECRET_KEY');
  return createClient<Database>(process.env.NEXT_PUBLIC_SUPABASE_URL!, key, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
}
