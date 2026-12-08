import 'server-only';
import { cache } from 'react';
import { redirect } from 'next/navigation';
import { createClient } from '@/lib/supabase/server';
import type { Role } from '@/types/backend';
import type { Session } from '@/types';
import { isSupabaseConfigured } from '@/lib/supabase/proxy';
import { decodeSession, SESSION_COOKIE } from '@/lib/session';

// Cột của "Profile" mà trang cần. Email đăng nhập chỉ nằm ở auth.users, client không đọc được.
export const PROFILE_COLUMNS =
  'id, role, full_name, avatar_url, headline, bio, faculty_id, major, cohort, student_code, academic_title, contact_email, phone, github_url, portfolio_url, is_active, created_at' as const;

// Hồ sơ của người đang đăng nhập (cache theo request). null = chưa đăng nhập.
export const getCurrentProfile = cache(async () => {
  const supabase = await createClient();
  const { data } = await supabase.auth.getClaims();
  const userId = data?.claims?.sub;
  if (!userId) return null;
  const { data: profile } = await supabase.from('Profile').select(PROFILE_COLUMNS).eq('id', userId).single();
  return profile;
});

// Điều hướng gọn gàng theo vai trò. Không thay thế RLS/RPC: nếu bị bỏ qua, database vẫn từ chối.
export async function requireRole(...roles: Role[]) {
  const profile = await getCurrentProfile();
  if (!profile) redirect('/login');
  if (!profile.is_active) redirect('/');
  if (roles.length > 0 && !roles.includes(profile.role)) redirect('/?error=forbidden');
  return profile;
}

export function isStaff(role: Role | undefined | null) {
  return role === 'lecturer' || role === 'admin';
}

// Phiên dạng frontend ({ userId, role }) cho layout / trang server. Có Supabase: lấy từ phiên Supabase (admin hiện như
// giảng viên — frontend chỉ có 3 vai trò). Chưa cấu hình Supabase: đọc cookie phiên giả của chế độ dữ liệu mẫu.
export async function getServerSession(): Promise<Session | null> {
  if (!isSupabaseConfigured()) {
    const { cookies } = await import('next/headers');
    return decodeSession((await cookies()).get(SESSION_COOKIE)?.value);
  }
  const profile = await getCurrentProfile();
  if (!profile || !profile.is_active) return null;
  return { userId: profile.id, role: profile.role === 'admin' ? 'lecturer' : profile.role };
}
