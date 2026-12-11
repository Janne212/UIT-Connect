import type { EmailOtpType } from '@supabase/supabase-js';
import { NextResponse, type NextRequest } from 'next/server';
import { createClient } from '@/lib/supabase/server';
import { safeInternalPath } from '@/lib/utils';

// Nhận liên kết trong email (xác nhận đăng ký, đặt lại mật khẩu, đổi email U-88), đổi thành phiên. Nhận cả hai dạng liên kết:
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
  // U-88: liên kết đổi email (trang Bảo mật và riêng tư). Supabase gửi liên kết tới cả email cũ và email mới. Không
  // kèm mã, không kèm lỗi = Supabase chỉ báo "hãy mở liên kết còn lại" -> email=partial. Còn lại (liên kết đã dùng,
  // hết hạn, hoặc mở ở trình duyệt khác nên không đổi được mã) -> email=check: email có thể ĐÃ đổi (thử trên Supabase
  // local: mở một liên kết là đổi xong, liên kết kia báo hết hạn), nên trang chỉ bảo xem lại email đăng nhập.
  if (next.startsWith('/settings/security')) {
    const partial = !tokenHash && !code && !searchParams.get('error');
    return NextResponse.redirect(new URL(`/settings/security?email=${partial ? 'partial' : 'check'}`, request.url));
  }
  // Liên kết sai hoặc hết hạn: quay về đăng nhập kèm lỗi để cho yêu cầu lại
  const recovery = type === 'recovery' || next.startsWith('/reset-password');
  return NextResponse.redirect(new URL(recovery ? '/forgot-password?error=expired' : '/login?error=confirm', request.url));
}
