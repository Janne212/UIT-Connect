import type { Metadata } from 'next'
import { Suspense } from 'react'
import AuthPromoPanel from '@/components/ui/auth-layout/auth-promo-panel'
import AuthFormFrame from '@/features/auth/components/auth-form-frame'
import ForgotPasswordForm from '@/features/auth/components/forgot-password-form'
import { RESET_STEPS } from '@/features/auth/constants'

export const metadata: Metadata = { title: 'Quên mật khẩu' }

export default function ForgotPasswordPage() {
  return (
    <>
      <AuthPromoPanel title="Lấy lại quyền truy cập" steps={RESET_STEPS} />
      <AuthFormFrame title="Quên mật khẩu">
        <Suspense>
          <ForgotPasswordForm />
        </Suspense>
      </AuthFormFrame>
    </>
  )
}
