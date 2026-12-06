import type { DB } from '@/lib/db';
import type { Enums } from '@/types/backend';

// RLS chỉ trả thông báo của chính người dùng. category: tab Duyệt bài / Kết nối / Nhóm / Hệ thống
export async function listNotifications(db: DB, category?: Enums<'NotificationCategory'>, limit = 50) {
  let query = db
    .from('Notification')
    .select('id, type, category, title, body, link_path, connection_id, post_id, team_id, read_at, created_at')
    .order('created_at', { ascending: false })
    .limit(limit);
  if (category) query = query.eq('category', category);
  const { data, error } = await query;
  if (error) throw error;
  return data;
}

export async function countUnreadNotifications(db: DB) {
  const { count, error } = await db.from('Notification').select('id', { count: 'exact', head: true }).is('read_at', null);
  if (error) throw error;
  return count ?? 0;
}
