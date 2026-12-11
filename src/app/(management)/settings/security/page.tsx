import type { Metadata } from 'next'
import { Suspense } from 'react'
import SecuritySettings from '@/features/auth/components/security-settings'

export const metadata: Metadata = { title: 'Bảo mật và riêng tư' }

/** U-88: đổi email, mật khẩu, đăng xuất mọi thiết bị, quyền riêng tư (mọi vai trò đã đăng nhập) */
export default function SecuritySettingsPage() {
  return (
    <Suspense>
      <SecuritySettings />
    </Suspense>
  )
}
