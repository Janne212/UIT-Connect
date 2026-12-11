'use client'

import Link from 'next/link'
import { useState, type FormEvent } from 'react'
import { useSearchParams } from 'next/navigation'
import Button from '@/components/ui/button/button'
import FormField from '@/components/ui/formfield/formfield'
import Icon from '@/components/ui/icon/icon'
import PasswordInput from '@/components/ui/input/password'
import { ApiError, updatePassword } from '@/api/auth'
import { BACKEND } from '@/api/backend/config'
import { useAction } from '@/hooks/use-api'
import { hasErrors, type Errors } from '@/lib/validate'
import { stopSessionCheck } from '@/lib/session-sync'

type Field = 'password' | 'confirm'

/**
 * L-12: đặt mật khẩu mới sau khi bấm liên kết trong email khôi phục (trước: email gửi được nhưng không có trang này).
 * Đổi xong thì phiên tạm của liên kết bị đăng xuất: đăng nhập lại bằng mật khẩu mới.
 * Liên kết hết hạn / đã dùng: /auth/confirm chuyển về /forgot-password?error=expired (không tới trang này).
 */
export default function ResetPasswordForm() {
  const params = useSearchParams()
  // Chế độ dữ liệu mẫu: không có email thật, trang "Đã gửi email khôi phục" mở thẳng trang này kèm ?email=
  const email = BACKEND ? null : params.get('email')
  const [password, setPassword] = useState('')
  const [confirm, setConfirm] = useState('')
  const [errors, setErrors] = useState<Errors<Field>>({})
  const [done, setDone] = useState(false)
  const action = useAction(updatePassword)

  if (!BACKEND && !email) return <LinkProblem />

  const submit = async (e: FormEvent) => {
    e.preventDefault()
    const next: Errors<Field> = {
      password: password.length < 8 ? 'Mật khẩu tối thiểu 8 ký tự.' : undefined,
      confirm: !confirm ? 'Vui lòng nhập lại mật khẩu.' : confirm !== password ? 'Mật khẩu nhập lại không khớp.' : undefined,
    }
    setErrors(next)
    if (hasErrors(next)) return
    // Server đăng xuất phiên tạm sau khi đổi: không coi là "phiên đổi ở tab khác" (S-07)
    if (BACKEND) stopSessionCheck()
    if (await action.run(password, confirm, email)) setDone(true)
  }

  if (done) {
    return (
      <div className="rounded-card border border-line bg-white p-6 text-center shadow-card">
        <span className="mx-auto grid size-12 place-items-center rounded-full bg-success-soft text-success">
          <Icon name="check" size={22} />
        </span>
        <h2 className="mt-4 text-subtitle">Đã đặt mật khẩu mới</h2>
        <p className="mt-2 text-body text-text-2">Hãy đăng nhập lại bằng mật khẩu vừa đặt.</p>
        {/* Tải lại hẳn trang (không chuyển trang trong ứng dụng): phiên tạm của liên kết vừa bị đăng xuất */}
        <a
          href="/login"
          className="mt-5 inline-flex h-9 items-center rounded-control bg-brand px-4 text-small font-semibold text-on-brand hover:bg-brand-hover"
        >
          Đăng nhập
        </a>
      </div>
    )
  }

  const apiError = action.error as ApiError | null
  const fieldError = (f: Field) => errors[f] ?? (apiError?.field === f ? apiError.message : undefined)
  const expired = !!apiError && !apiError.field && /hết hạn|không hợp lệ/i.test(apiError.message)

  return (
    <form onSubmit={submit} noValidate className="flex flex-col gap-4">
      {email && (
        <p className="text-body text-text-2">
          Tài khoản: <strong className="text-text">{email}</strong>
        </p>
      )}
      <FormField label="Mật khẩu mới" htmlFor="password" required hint="Tối thiểu 8 ký tự." error={fieldError('password')}>
        <PasswordInput
          id="password"
          autoComplete="new-password"
          value={password}
          onChange={(e) => {
            action.setError(null)
            setPassword(e.target.value)
          }}
          invalid={!!fieldError('password')}
        />
      </FormField>
      <FormField label="Nhập lại mật khẩu mới" htmlFor="confirm" required error={fieldError('confirm')}>
        <PasswordInput
          id="confirm"
          autoComplete="new-password"
          value={confirm}
          onChange={(e) => {
            action.setError(null)
            setConfirm(e.target.value)
          }}
          invalid={!!fieldError('confirm')}
        />
      </FormField>
      {apiError && !apiError.field && (
        <p role="alert" className="text-caption text-danger">
          {apiError.message}{' '}
          {expired && (
            <Link href="/forgot-password" className="font-semibold text-brand hover:underline">
              Gửi lại email khôi phục
            </Link>
          )}
        </p>
      )}
      <Button type="submit" fullWidth disabled={action.pending}>
        {action.pending ? 'Đang lưu…' : 'Đặt mật khẩu mới'}
      </Button>
      <p className="text-center text-body text-text-2">
        Nhớ ra mật khẩu?{' '}
        <Link href="/login" className="font-semibold text-brand hover:underline">
          Đăng nhập
        </Link>
      </p>
    </form>
  )
}

/** Mở trang mà không qua liên kết khôi phục */
function LinkProblem() {
  return (
    <div className="rounded-card border border-line bg-white p-6 text-center shadow-card">
      <span className="mx-auto grid size-12 place-items-center rounded-full bg-warning-soft text-warning">
        <Icon name="alert-circle" size={22} />
      </span>
      <h2 className="mt-4 text-subtitle">Liên kết không hợp lệ</h2>
      <p className="mt-2 text-body text-text-2">
        Hãy mở trang này bằng liên kết trong email khôi phục mật khẩu, hoặc gửi lại yêu cầu.
      </p>
      <Link
        href="/forgot-password"
        className="mt-5 inline-flex h-9 items-center rounded-control bg-brand px-4 text-small font-semibold text-on-brand hover:bg-brand-hover"
      >
        Gửi lại email khôi phục
      </Link>
    </div>
  )
}
