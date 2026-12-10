import { NextResponse, type NextRequest } from 'next/server';
import { createClient } from '@/lib/supabase/server';
import { safeInternalPath } from '@/lib/utils';
import { COMPLETE_SIGNUP_PATH, ROLE_HOME } from '@/constants/roles';
import type { Role } from '@/types';

// L-14: Google / Apple chuyển về đây kèm ?code= (PKCE, cookie code_verifier do startOAuthAction ghi). Đổi mã lấy phiên:
// - tài khoản mới (hồ sơ signup_pending) -> /register/complete chọn vai trò, điền thông tin còn thiếu
// - tài khoản bị khóa -> đăng xuất, về /login?error=locked
// - còn lại -> `next` (đường dẫn nội bộ) hoặc trang chính của vai trò
export async function GET(request: NextRequest) {
  const { searchParams } = new URL(request.url);
  const code = searchParams.get('code');
  const fail = (reason: string) => NextResponse.redirect(new URL(`/login?error=${reason}`, request.url));
  if (!code || searchParams.get('error')) return fail('oauth');

  const supabase = await createClient();
  const { data, error } = await supabase.auth.exchangeCodeForSession(code);
  if (error || !data.user) return fail('oauth');

  const { data: profile } = await supabase
    .from('Profile')
    .select('role, is_active, signup_pending')
    .eq('id', data.user.id)
    .maybeSingle();
  if (!profile) return fail('oauth');
  if (!profile.is_active) {
    await supabase.auth.signOut();
    return fail('locked');
  }
  if (profile.signup_pending) return NextResponse.redirect(new URL(COMPLETE_SIGNUP_PATH, request.url));
  const next = safeInternalPath(searchParams.get('next'), ROLE_HOME[profile.role as Role]);
  return NextResponse.redirect(new URL(next, request.url));
}
