import type { Metadata } from 'next'
import AuthPromoPanel from '@/components/ui/auth-layout/auth-promo-panel'
import AuthFormFrame from '@/features/auth/components/auth-form-frame'
import RegisterForm from '@/features/auth/components/register-form'
import { COMPANY_REGISTER_BULLETS } from '@/features/auth/constants'

export const metadata: Metadata = { title: 'Đăng ký doanh nghiệp' }

export default function RegisterPage() {
  return (
    <>
      <AuthPromoPanel
        title="Tham gia cổng kết nối doanh nghiệp và sinh viên UIT"
        bullets={COMPANY_REGISTER_BULLETS}
      />
      <AuthFormFrame title="Đăng ký tài khoản">
        <RegisterForm type="company" />
      </AuthFormFrame>
    </>
  )
}
