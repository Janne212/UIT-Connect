import type { DB } from '@/lib/db';
import { DEFAULT_CONNECTION_MAX_MB, DEFAULT_POST_MAX_MB, POST_TAG_KINDS } from '@/lib/constants';
import type { ReasonContext, ReasonOption, Tag, TagKind } from '@/types/backend';

// Danh mục nhãn (lĩnh vực, kỹ năng, ngôn ngữ lập trình, công nghệ…); mặc định: các nhóm gắn được cho bài đăng
export async function listTags(db: DB, kinds: TagKind[] = POST_TAG_KINDS): Promise<Tag[]> {
  const { data, error } = await db
    .from('Tag')
    .select('id, tag_kind, name, slug')
    .eq('is_active', true)
    .in('tag_kind', kinds)
    .order('tag_kind')
    .order('name');
  if (error) throw error;
  return data;
}

export async function listFaculties(db: DB) {
  const { data, error } = await db.from('Faculty').select('id, code, name').eq('is_active', true).order('sort_order');
  if (error) throw error;
  return data;
}

// Lý do có sẵn cho: từ chối bài đăng / từ chối kết nối / dừng kết nối
export async function listReasonOptions(db: DB, context: ReasonContext): Promise<ReasonOption[]> {
  const { data, error } = await db
    .from('ReasonOption')
    .select('id, code, label, is_other')
    .eq('reason_context', context)
    .eq('is_active', true)
    .order('sort_order');
  if (error) throw error;
  return data;
}

async function getSettings(db: DB, keys: string[]) {
  const { data, error } = await db.from('SystemSetting').select('setting_key, value').in('setting_key', keys);
  if (error) throw error;
  return new Map(data.map((r) => [r.setting_key, r.value]));
}

// Các lựa chọn thời hạn phản hồi (SystemSetting.connection_ttl_options_days / connection_default_ttl_days)
export async function getConnectionTtlOptions(db: DB): Promise<{ options: number[]; defaultDays: number }> {
  const map = await getSettings(db, ['connection_ttl_options_days', 'connection_default_ttl_days']);
  const raw = map.get('connection_ttl_options_days');
  const options = Array.isArray(raw) ? raw.map(Number).filter((n) => Number.isInteger(n) && n > 0) : [3, 7, 14, 30];
  const def = Number(map.get('connection_default_ttl_days'));
  return { options, defaultDays: options.includes(def) ? def : options[0] };
}

// Giới hạn tệp đính kèm (SystemSetting) để kiểm tra ở trình duyệt trước khi tải lên
export async function getAttachmentLimits(db: DB): Promise<{ postMaxMb: number; connectionMaxMb: number; allowedMime: string[] }> {
  const map = await getSettings(db, ['post_attachment_max_mb', 'connection_attachment_max_mb', 'attachment_allowed_mime']);
  const mime = map.get('attachment_allowed_mime');
  return {
    postMaxMb: Number(map.get('post_attachment_max_mb') ?? DEFAULT_POST_MAX_MB),
    connectionMaxMb: Number(map.get('connection_attachment_max_mb') ?? DEFAULT_CONNECTION_MAX_MB),
    allowedMime: Array.isArray(mime) ? mime.map(String) : [],
  };
}

// Giảng viên để chọn GVHD cho project
export async function listLecturers(db: DB) {
  const { data, error } = await db
    .from('Profile')
    .select('id, full_name, academic_title')
    .eq('role', 'lecturer')
    .eq('is_active', true)
    .order('full_name');
  if (error) throw error;
  return data;
}
