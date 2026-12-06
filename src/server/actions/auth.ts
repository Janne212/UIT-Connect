'use server';

import { redirect } from 'next/navigation';
import { createClient } from '@/lib/supabase/server';
import { getCurrentProfile } from '@/lib/auth/session';
import { ROLE_HOME } from '@/constants/roles';
import { zodErrorState } from '@/lib/errors';
import { formToObject } from '@/lib/validation/form';
import { forgotPasswordSchema, loginSchema, registerSchema, resetPasswordSchema } from '@/lib/validation/schemas';
import type { ActionState } from '@/types/backend';

// Chỉ chấp nhận đường dẫn nội bộ để tránh chuyển hướng ra ngoài site (open redirect)
function safeNext(value: FormDataEntryValue | null, fallback: string): string {
  const next = typeof value === 'string' ? value : '';
  return next.startsWith('/') && !next.startsWith('//') && !next.startsWith('/\\') ? next : fallback;
}

// ---------------------------------------------------------------- Chức năng 1: Đăng nhập
export async function signIn(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const parsed = loginSchema.safeParse(formToObject(formData));
  if (!parsed.success) return zodErrorState(parsed.error);
  const supabase = await createClient();
  const { data, error } = await supabase.auth.signInWithPassword(parsed.data);
  if (error) {
    if (error.code === 'email_not_confirmed') return { error: 'Tài khoản chưa xác nhận email. Hãy mở thư xác nhận rồi đăng nhập lại.' };
    if (error.code === 'user_banned') return { error: 'Tài khoản đã bị khóa. Hãy liên hệ quản trị viên.' };
    return { error: 'Email hoặc mật khẩu không đúng' }; // đúng câu trong acceptance criteria
  }
  // Điều hướng theo vai trò (docs/FLOW.md mục 2): có ?next thì quay lại, không thì về trang chính của vai trò
  const { data: profile } = await supabase.from('Profile').select('role').eq('id', data.user.id).single();
  const role = profile?.role;
  const home = role === 'admin' ? ROLE_HOME.lecturer : role && role in ROLE_HOME ? ROLE_HOME[role as keyof typeof ROLE_HOME] : '/';
  redirect(safeNext(formData.get('next'), home));
}

export async function signOut() {
  const supabase = await createClient();
  await supabase.auth.signOut();
  redirect('/');
}

// ---------------------------------------------------------------- Đăng ký (sinh viên hoặc doanh nghiệp)
export async function signUp(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const parsed = registerSchema.safeParse(formToObject(formData));
  if (!parsed.success) return zodErrorState(parsed.error);
  const input = parsed.data;

  const supabase = await createClient();
  const { data, error } = await supabase.auth.signUp({
    email: input.email,
    password: input.password,
    options: {
      // trigger handle_new_user (schema logic) đọc metadata: role chỉ nhận student|company; khoa/ngành/khóa;
      // điện thoại; đồng ý điều khoản; doanh nghiệp có company_name thì tạo luôn "Company"
      data: input.role === 'student'
        ? { role: 'student', full_name: input.full_name, faculty_code: input.faculty_code, major: input.major,
            cohort: input.cohort, phone: input.phone, accepted_terms: input.accepted_terms }
        : { role: 'company', full_name: input.full_name, company_name: input.company_name, phone: input.phone,
            website: input.website, accepted_terms: input.accepted_terms },
      emailRedirectTo: `${process.env.NEXT_PUBLIC_SITE_URL}/auth/confirm`,
    },
  });
  if (error) {
    if (error.code === 'user_already_exists' || error.code === 'email_exists') return { error: 'Email đã được sử dụng', fieldErrors: { email: 'Email đã được sử dụng' } };
    if (error.code === 'weak_password') return { error: 'Mật khẩu quá yếu', fieldErrors: { password: 'Mật khẩu quá yếu' } };
    return { error: 'Không đăng ký được. Hãy kiểm tra lại thông tin.' };
  }
  // Khi bật "Confirm email", Supabase trả user không có identity cho email đã tồn tại (để không lộ email)
  if (data.user && data.user.identities?.length === 0) {
    return { error: 'Email đã được sử dụng', fieldErrors: { email: 'Email đã được sử dụng' } };
  }

  // Acceptance criteria: đăng ký xong chuyển sang mục Đăng nhập (kể cả khi Supabase tắt xác nhận email)
  if (data.session) await supabase.auth.signOut();
  redirect(`/login?registered=${data.session ? '1' : 'confirm'}`);
}

// ---------------------------------------------------------------- Quên / đặt lại mật khẩu
export async function requestPasswordReset(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const parsed = forgotPasswordSchema.safeParse(formToObject(formData));
  if (!parsed.success) return zodErrorState(parsed.error);
  const supabase = await createClient();
  await supabase.auth.resetPasswordForEmail(parsed.data.email, {
    redirectTo: `${process.env.NEXT_PUBLIC_SITE_URL}/auth/confirm?next=/reset-password`,
  });
  // Luôn trả cùng một câu để không lộ email nào đã đăng ký
  return { ok: true, message: 'Nếu email đã đăng ký, bạn sẽ nhận được liên kết đặt lại mật khẩu.' };
}

export async function updatePassword(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const profile = await getCurrentProfile();
  if (!profile) return { error: 'Liên kết đặt lại mật khẩu đã hết hạn. Hãy yêu cầu lại.' };
  const parsed = resetPasswordSchema.safeParse(formToObject(formData));
  if (!parsed.success) return zodErrorState(parsed.error);
  const supabase = await createClient();
  const { error } = await supabase.auth.updateUser({ password: parsed.data.password });
  if (error) return { error: error.code === 'same_password' ? 'Mật khẩu mới phải khác mật khẩu cũ' : 'Không đổi được mật khẩu, hãy thử lại' };
  await supabase.auth.signOut();
  redirect('/login?reset=1');
}
