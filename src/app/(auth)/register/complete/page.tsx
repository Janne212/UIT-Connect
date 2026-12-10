import type { Metadata } from 'next'
import { redirect } from 'next/navigation'
import AuthPromoPanel from '@/components/ui/auth-layout/auth-promo-panel'
import AuthFormFrame from '@/features/auth/components/auth-form-frame'
import CompleteSignupForm from '@/features/auth/components/complete-signup-form'
import { REGISTER_BULLETS } from '@/features/auth/constants'
import { ROLE_HOME } from '@/constants/roles'
import { isSupabaseConfigured } from '@/lib/supabase/proxy'
import { createClient } from '@/lib/supabase/server'

export const metadata: Metadata = { title: 'Hoàn tất đăng ký' }

type Params = Promise<{ type?: string; email?: string; name?: string; provider?: string }>

/**
 * L-14: hoàn tất đăng ký sau khi đăng nhập lần đầu bằng Google / Apple (chọn Sinh viên / Doanh nghiệp, điền ngành hoặc
 * tên doanh nghiệp). Chế độ Supabase: lấy email, họ tên từ phiên Google / Apple; chế độ dữ liệu mẫu: từ tham số do popup
 * giả lập ở trang Đăng nhập truyền sang.
 */
export default async function CompleteSignupPage({ searchParams }: { searchParams: Params }) {
  const params = await searchParams
  const type = params.type === 'company' ? 'company' : 'student'
  let profile: { email: string; name: string; provider?: 'google' | 'apple' }

  if (isSupabaseConfigured()) {
    const supabase = await createClient()
    const { data } = await supabase.auth.getUser()
    if (!data.user) redirect('/login')
    const { data: row } = await supabase
      .from('Profile')
      .select('role, signup_pending')
      .eq('id', data.user.id)
      .maybeSingle()
    if (row && !row.signup_pending) redirect(ROLE_HOME[row.role])
    const meta = data.user.user_metadata ?? {}
    profile = { email: data.user.email ?? '', name: String(meta.full_name ?? meta.name ?? '') }
  } else {
    if (!params.email || (params.provider !== 'google' && params.provider !== 'apple')) redirect('/login')
    profile = { email: params.email, name: params.name ?? '', provider: params.provider }
  }

  return (
    <>
      <AuthPromoPanel
        title="Chỉ còn một bước nữa"
        description="Chọn loại tài khoản và bổ sung vài thông tin để bắt đầu dùng UIT Connect."
        bullets={REGISTER_BULLETS}
      />
      <AuthFormFrame title="Hoàn tất đăng ký">
        <CompleteSignupForm key={type} type={type} {...profile} />
      </AuthFormFrame>
    </>
  )
}
