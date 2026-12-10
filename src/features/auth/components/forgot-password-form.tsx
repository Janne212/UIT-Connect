'use client'

import Link from 'next/link'
import { useState, type FormEvent } from 'react'
import { useSearchParams } from 'next/navigation'
import Button from '@/components/ui/button/button'
import LinkButton from '@/components/ui/button/link-button'
import FormField from '@/components/ui/formfield/formfield'
import Icon from '@/components/ui/icon/icon'
import TextInput from '@/components/ui/input/text'
import { ApiError, requestPasswordReset } from '@/api/auth'
import { BACKEND } from '@/api/backend/config'
import { RESET_PASSWORD_PATH } from '@/constants/roles'
import { useAction } from '@/hooks/use-api'
import { isEmail } from '@/lib/validate'

/** Form quên mật khẩu (Figma: 5. Quên mật khẩu) */
export default function ForgotPasswordForm() {
  // L-12: liên kết khôi phục hết hạn / đã dùng thì /auth/confirm chuyển về đây kèm ?error=expired
  const expired = useSearchParams().get('error') === 'expired'
  const [email, setEmail] = useState('')
  const [error, setError] = useState<string>()
  const [sent, setSent] = useState(false)
  const action = useAction(requestPasswordReset)

  const submit = async (e: FormEvent) => {
    e.preventDefault()
    const msg = !email.trim() ? 'Vui lòng nhập email.' : !isEmail(email) ? 'Email không hợp lệ.' : undefined
    setError(msg)
    if (msg) return
    if (await action.run(email)) setSent(true)
  }

  if (sent) {
    return (
      <div className="rounded-card border border-line bg-white p-6 text-center shadow-card">
        <span className="mx-auto grid size-12 place-items-center rounded-full bg-success-soft text-success">
          <Icon name="mail" size={22} />
        </span>
        <h2 className="mt-4 text-subtitle">Đã gửi email khôi phục</h2>
        <p className="mt-2 text-body text-text-2">
          Kiểm tra hộp thư <strong className="text-text">{email}</strong> và bấm vào liên kết trong vòng 15
          phút để đặt mật khẩu mới.
        </p>
        {/* L-12: chế độ dữ liệu mẫu không gửi email thật: mở thẳng trang đặt mật khẩu mới như khi bấm liên kết */}
        {!BACKEND && (
          <Link
            href={`${RESET_PASSWORD_PATH}?email=${encodeURIComponent(email.trim())}`}
            className="mt-4 inline-flex items-center gap-1 text-small font-semibold text-brand hover:underline"
          >
            Mở liên kết trong email (dữ liệu mẫu) <Icon name="arrow-right" size={14} />
          </Link>
        )}
        {/* U-68: hai nút cùng cỡ, cùng độ rộng (trước: nút "Gửi lại" và link "Về đăng nhập" khác chiều cao / cỡ chữ) */}
        <div className="mx-auto mt-5 grid max-w-xs grid-cols-2 gap-3">
          <Button variant="secondary" size="sm" fullWidth onClick={() => setSent(false)}>
            Gửi lại
          </Button>
          <LinkButton href="/login" size="sm" fullWidth>
            Về đăng nhập
          </LinkButton>
        </div>
      </div>
    )
  }

  const apiError = action.error as ApiError | null
  return (
    <form onSubmit={submit} noValidate className="flex flex-col gap-4">
      {expired && (
        <p role="alert" className="rounded-control bg-danger-soft px-3 py-2.5 text-caption text-danger">
          Liên kết đặt lại mật khẩu đã hết hạn hoặc đã được dùng. Hãy gửi lại yêu cầu.
        </p>
      )}
      <FormField label="Email" htmlFor="email" required error={error ?? apiError?.message}>
        <TextInput
          id="email"
          type="email"
          autoComplete="email"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          invalid={!!(error ?? apiError)}
          placeholder="24521981@gm.uit.edu.vn"
        />
      </FormField>
      <Button type="submit" fullWidth disabled={action.pending}>
        {action.pending ? 'Đang gửi…' : 'Gửi yêu cầu khôi phục'}
      </Button>
      <p className="text-center text-body text-text-2">
        Chưa có tài khoản?{' '}
        <Link href="/register/student" className="font-semibold text-brand hover:underline">
          Đăng ký
        </Link>
      </p>
    </form>
  )
}
