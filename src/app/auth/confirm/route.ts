import type { EmailOtpType } from '@supabase/supabase-js';
import { NextResponse, type NextRequest } from 'next/server';
import { createClient } from '@/lib/supabase/server';
import { safeInternalPath } from '@/lib/utils';

// Nhận liên kết trong email (xác nhận đăng ký, đặt lại mật khẩu), đổi thành phiên. Nhận cả hai dạng liên kết:
// - Mẫu email khuyến nghị cho SSR: {{ .SiteURL }}/auth/confirm?token_hash={{ .TokenHash }}&type=email
//   (reset password: &type=recovery&next=/reset-password) -> verifyOtp
// - Mẫu email mặc định của Supabase ({{ .ConfirmationURL }}): Supabase xác minh trước rồi chuyển về đây kèm ?code=
//   -> exchangeCodeForSession (cần cookie code_verifier, tức mở liên kết trên cùng trình duyệt đã đăng ký)
export async function GET(request: NextRequest) {
  const { searchParams } = new URL(request.url);
  const tokenHash = searchParams.get('token_hash');
  const type = searchParams.get('type') as EmailOtpType | null;
  const code = searchParams.get('code');
  const next = safeInternalPath(searchParams.get('next'), '/');

  if (tokenHash && type) {
    const supabase = await createClient();
    const { error } = await supabase.auth.verifyOtp({ type, token_hash: tokenHash });
    if (!error) return NextResponse.redirect(new URL(next, request.url));
  } else if (code) {
    const supabase = await createClient();
    const { error } = await supabase.auth.exchangeCodeForSession(code);
    if (!error) return NextResponse.redirect(new URL(next, request.url));
  }
  // Liên kết sai hoặc hết hạn: quay về đăng nhập kèm lỗi để cho yêu cầu lại
  const recovery = type === 'recovery' || next.startsWith('/reset-password');
  return NextResponse.redirect(new URL(recovery ? '/forgot-password?error=expired' : '/login?error=confirm', request.url));
}
