import type { Metadata } from 'next'
import { Suspense } from 'react'
import AuthPromoPanel from '@/components/ui/auth-layout/auth-promo-panel'
import AuthFormFrame from '@/features/auth/components/auth-form-frame'
import LoginForm from '@/features/auth/components/login-form'

export const metadata: Metadata = { title: 'Đăng nhập' }

export default function LoginPage() {
  return (
    <>
      <AuthPromoPanel
        title="Chào mừng trở lại"
        description="Đăng nhập để tiếp tục theo dõi bài toán, sản phẩm và các kết nối của bạn."
      />
      <AuthFormFrame title="Đăng nhập">
        <Suspense>
          <LoginForm />
        </Suspense>
      </AuthFormFrame>
    </>
  )
}
