import type { Metadata } from 'next'
import { Suspense } from 'react'
import AuthPromoPanel from '@/components/ui/auth-layout/auth-promo-panel'
import AuthFormFrame from '@/features/auth/components/auth-form-frame'
import ResetPasswordForm from '@/features/auth/components/reset-password-form'
import { RESET_STEPS } from '@/features/auth/constants'

export const metadata: Metadata = { title: 'Đặt mật khẩu mới' }

/** L-12: trang nhập mật khẩu mới, mở từ liên kết trong email khôi phục (/auth/confirm?…&next=/reset-password) */
export default function ResetPasswordPage() {
  return (
    <>
      <AuthPromoPanel title="Lấy lại quyền truy cập" steps={RESET_STEPS} />
      <AuthFormFrame title="Đặt mật khẩu mới">
        <Suspense>
          <ResetPasswordForm />
        </Suspense>
      </AuthFormFrame>
    </>
  )
}
