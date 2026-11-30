import type { DB } from '@/lib/db';

export const COMPANY_COLUMNS =
  'id, owner_id, name, short_description, contact_email, phone, website, description, logo_url, partner_since_year, representative_name, representative_title, representative_email, representative_phone, representative_website, created_at, updated_at' as const;

// Company đọc được bởi MỌI người đã đăng nhập, nên phải lọc theo owner_id khi cần "doanh nghiệp của tôi"
export async function getMyCompany(db: DB, userId: string) {
  const { data, error } = await db.from('Company').select(COMPANY_COLUMNS).eq('owner_id', userId).maybeSingle();
  if (error) throw error;
  return data;
}

export async function getCompany(db: DB, id: string) {
  const { data, error } = await db
    .from('Company')
    .select(`${COMPANY_COLUMNS}, CompanyTag(Tag(id, tag_kind, name, slug))`)
    .eq('id', id)
    .maybeSingle();
  if (error) throw error;
  return data;
}
