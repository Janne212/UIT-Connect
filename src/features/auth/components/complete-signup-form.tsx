'use client'

import type { AccountType } from '@/components/ui/auth-layout/account-type-selector'
import RegisterForm from './register-form'

/** L-14: form hoàn tất đăng ký sau Google / Apple (dùng lại form đăng ký, bỏ ô email / mật khẩu) */
export default function CompleteSignupForm({
  type,
  email,
  name,
  provider,
}: {
  type: AccountType
  email: string
  name: string
  /** Chỉ có ở chế độ dữ liệu mẫu */
  provider?: 'google' | 'apple'
}) {
  const switchHref = (t: AccountType) => {
    const q = new URLSearchParams({ type: t })
    if (provider) {
      q.set('provider', provider)
      q.set('email', email)
      q.set('name', name)
    }
    return `/register/complete?${q}`
  }
  return (
    <RegisterForm
      type={type}
      complete={{ email, name, oauth: provider ? { provider, email, name } : undefined, switchHref }}
    />
  )
}
