'use client'

import Link from 'next/link'
import { useEffect, useState, type FormEvent, type ReactNode } from 'react'
import { useSearchParams } from 'next/navigation'
import PageContainer from '@/components/shared/page-container/page-container'
import StatusBadge from '@/components/ui/badge/status-badge'
import Button from '@/components/ui/button/button'
import LoadError from '@/components/ui/empty-state/load-error'
import FormField from '@/components/ui/formfield/formfield'
import Icon, { type IconName } from '@/components/ui/icon/icon'
import PasswordInput from '@/components/ui/input/password'
import TextInput from '@/components/ui/input/text'
import ConfirmDialog from '@/components/ui/modal/confirm-dialog'
import PageSectionHeader from '@/components/ui/pagehero/section'
import Skeleton, { SkeletonRegion, SkeletonText } from '@/components/ui/skeleton/skeleton'
import { useToast } from '@/components/ui/toast/toast'
import {
  changeEmail,
  changePassword,
  getSecurityInfo,
  requestPasswordReset,
  signOutEverywhere,
  type ApiError,
} from '@/api/auth'
import { BACKEND } from '@/api/backend/config'
import { useAction, useApi } from '@/hooks/use-api'
import { useRequiredSession } from '@/hooks/use-session'
import { writeSessionCookie } from '@/lib/session'
import { stopSessionCheck } from '@/lib/session-sync'
import { formatDate } from '@/lib/format'
import { hasErrors, isEmail, type Errors } from '@/lib/validate'
import type { Role, SecurityInfo } from '@/types'

/** Trang sửa hồ sơ công khai theo vai trò (GV, quản trị viên chưa có) */
const PROFILE_SETTINGS: Partial<Record<Role, string>> = {
  student: '/settings/student',
  company: '/settings/company',
}

const PROVIDER_LABEL: Record<string, string> = {
  email: 'Email và mật khẩu',
  google: 'Google',
  apple: 'Apple',
}

/** Kết quả mở liên kết đổi email (/auth/confirm chuyển về đây kèm ?email=) */
const EMAIL_LINK_RESULT: Record<string, { tone: 'success' | 'info' | 'danger'; text: string }> = {
  done: { tone: 'success', text: 'Đã xác nhận đổi email đăng nhập.' },
  partial: {
    tone: 'info',
    text: 'Đã xác nhận một email. Hãy mở liên kết trong email còn lại để hoàn tất đổi email.',
  },
  check: {
    tone: 'info',
    text: 'Liên kết đổi email đã được dùng hoặc đã hết hạn. Xem email đăng nhập bên dưới: nếu chưa đổi, hãy gửi yêu cầu lại.',
  },
}

/**
 * U-88: trang Bảo mật và riêng tư (mục "Bảo mật và riêng tư" trong popup tài khoản, mọi vai trò): đổi email đăng
 * nhập, đổi mật khẩu, đăng xuất khỏi mọi thiết bị, xem ai thấy được thông tin nào của mình.
 */
export default function SecuritySettings() {
  const session = useRequiredSession()
  const params = useSearchParams()
  const toast = useToast()
  const info = useApi(getSecurityInfo, [session.userId])
  const emailLink = params.get('email')

  // Thông báo kết quả của liên kết trong email một lần, rồi bỏ ?email= khỏi địa chỉ (tải lại không báo lại)
  useEffect(() => {
    const result = emailLink ? EMAIL_LINK_RESULT[emailLink] : undefined
    if (!result) return
    toast.show(result.text, result.tone)
    window.history.replaceState(null, '', window.location.pathname)
  }, [emailLink, toast])

  return (
    <PageContainer width="narrow">
      <PageSectionHeader
        title="Bảo mật và riêng tư"
        description="Quản lý thông tin đăng nhập, phiên đăng nhập và những thông tin người khác thấy được."
        className="mb-8"
      />
      {info.error && !info.data ? (
        <LoadError onRetry={info.reload} retrying={info.loading} />
      ) : !info.data ? (
        <SecuritySkeleton />
      ) : (
        <div className="flex flex-col gap-6">
          <EmailSection info={info.data} onChanged={info.reload} />
          <PasswordSection info={info.data} />
          <SessionsSection info={info.data} />
          <PrivacySection info={info.data} role={session.role} />
        </div>
      )}
    </PageContainer>
  )
}

function Card({
  icon,
  title,
  description,
  children,
}: {
  icon: IconName
  title: string
  description?: ReactNode
  children: ReactNode
}) {
  return (
    <section className="rounded-card border border-line bg-white p-6 shadow-card sm:p-8">
      <div className="flex items-start gap-3">
        <span className="grid size-9 shrink-0 place-items-center rounded-lg bg-brand-softer text-brand">
          <Icon name={icon} size={18} />
        </span>
        <div className="min-w-0">
          <h2 className="text-heading">{title}</h2>
          {description && <p className="mt-1 text-body text-text-2">{description}</p>}
        </div>
      </div>
      <div className="mt-5">{children}</div>
    </section>
  )
}

function SecuritySkeleton() {
  return (
    <SkeletonRegion className="flex flex-col gap-6">
      {[0, 1, 2].map((i) => (
        <div key={i} className="rounded-card border border-line bg-white p-6 shadow-card sm:p-8">
          <div className="flex items-start gap-3">
            <Skeleton className="size-9 rounded-lg" />
            <div className="flex-1">
              <Skeleton className="h-6 w-48" />
              <SkeletonText lines={1} className="mt-2" />
            </div>
          </div>
          <Skeleton className="mt-5 h-10 w-full" />
        </div>
      ))}
    </SkeletonRegion>
  )
}

// ---------------------------------------------------------------- Email đăng nhập
type EmailField = 'email' | 'current'

function EmailSection({ info, onChanged }: { info: SecurityInfo; onChanged: () => void }) {
  const toast = useToast()
  const [editing, setEditing] = useState(false)
  const [email, setEmail] = useState('')
  const [current, setCurrent] = useState('')
  const [errors, setErrors] = useState<Errors<EmailField>>({})
  const action = useAction(changeEmail)
  const apiError = action.error as ApiError | null
  const err = (f: EmailField) => errors[f] ?? (apiError?.field === f ? apiError.message : undefined)

  const cancel = () => {
    setEditing(false)
    setEmail('')
    setCurrent('')
    setErrors({})
    action.setError(null)
  }

  const submit = async (e: FormEvent) => {
    e.preventDefault()
    const next: Errors<EmailField> = {
      email: !email.trim()
        ? 'Vui lòng nhập email mới.'
        : !isEmail(email)
          ? 'Email mới không hợp lệ.'
          : email.trim().toLowerCase() === info.email.toLowerCase()
            ? 'Email mới trùng email đang dùng.'
            : undefined,
      current: info.hasPassword && !current ? 'Vui lòng nhập mật khẩu hiện tại.' : undefined,
    }
    setErrors(next)
    if (hasErrors(next)) return
    // Chế độ Supabase: kiểm tra mật khẩu bằng cách đăng nhập lại, cookie phiên được ghi mới (cùng tài khoản)
    if (BACKEND) stopSessionCheck()
    const res = await action.run(email, current)
    if (!res) return
    cancel()
    toast.show(
      res.pending
        ? `Đã gửi liên kết xác nhận tới ${info.email} và ${res.email}. Mở liên kết trong cả hai email để hoàn tất.`
        : `Đã đổi email đăng nhập thành ${res.email}.`,
      'success',
    )
    onChanged()
  }

  return (
    <Card
      icon="mail"
      title="Email đăng nhập"
      description="Email dùng để đăng nhập và nhận thông báo, chỉ bạn thấy. Email liên hệ trên hồ sơ là thông tin riêng, không đổi theo."
    >
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-control bg-surface px-4 py-3">
        <span className="min-w-0 truncate text-body font-semibold text-text">{info.email}</span>
        {!editing && (
          <Button variant="outline" size="sm" onClick={() => setEditing(true)}>
            Đổi email
          </Button>
        )}
      </div>
      {info.pendingEmail && (
        <p className="mt-3 flex items-start gap-2 text-caption text-text-2">
          <Icon name="alert-circle" size={15} className="mt-0.5 shrink-0 text-warning" />
          <span>
            Đang chờ xác nhận đổi sang <strong className="text-text">{info.pendingEmail}</strong>. Hãy mở liên
            kết trong cả email cũ và email mới.
          </span>
        </p>
      )}
      {editing && (
        <form onSubmit={submit} noValidate className="mt-5 flex flex-col gap-4">
          <FormField label="Email mới" htmlFor="new-email" required error={err('email')}>
            <TextInput
              id="new-email"
              type="email"
              autoComplete="email"
              inputSize="sm"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              invalid={!!err('email')}
            />
          </FormField>
          {info.hasPassword && (
            <FormField label="Mật khẩu hiện tại" htmlFor="email-current" required error={err('current')}>
              <PasswordInput
                id="email-current"
                inputSize="sm"
                value={current}
                onChange={(e) => setCurrent(e.target.value)}
                invalid={!!err('current')}
              />
            </FormField>
          )}
          {apiError && !apiError.field && <p className="text-caption text-danger">{apiError.message}</p>}
          <p className="text-caption text-text-3">
            {BACKEND
              ? 'Liên kết xác nhận được gửi tới cả email hiện tại và email mới. Email chỉ đổi khi bạn mở đủ hai liên kết.'
              : 'Chế độ dữ liệu mẫu không gửi email: email đổi ngay.'}
          </p>
          <div className="flex justify-end gap-3">
            <Button variant="secondary" size="sm" type="button" onClick={cancel} disabled={action.pending}>
              Hủy
            </Button>
            <Button size="sm" type="submit" disabled={action.pending}>
              {action.pending ? 'Đang gửi…' : 'Đổi email'}
            </Button>
          </div>
        </form>
      )}
    </Card>
  )
}

// ---------------------------------------------------------------- Mật khẩu
type PasswordField = 'current' | 'password' | 'confirm'

function PasswordSection({ info }: { info: SecurityInfo }) {
  const toast = useToast()
  const [values, setValues] = useState<Record<PasswordField, string>>({
    current: '',
    password: '',
    confirm: '',
  })
  const [errors, setErrors] = useState<Errors<PasswordField>>({})
  const action = useAction(changePassword)
  const reset = useAction(requestPasswordReset)
  const apiError = action.error as ApiError | null
  const err = (f: PasswordField) => errors[f] ?? (apiError?.field === f ? apiError.message : undefined)
  const set = (f: PasswordField, v: string) => setValues((x) => ({ ...x, [f]: v }))

  // Tài khoản chỉ đăng nhập bằng Google / Apple: chưa có mật khẩu, đặt mật khẩu qua email khôi phục
  if (!info.hasPassword) {
    return (
      <Card
        icon="lock"
        title="Mật khẩu"
        description="Tài khoản của bạn đăng nhập bằng Google / Apple nên chưa có mật khẩu. Đặt mật khẩu để đăng nhập được bằng email."
      >
        {reset.error && <p className="mb-3 text-caption text-danger">{reset.error.message}</p>}
        <Button
          variant="outline"
          size="sm"
          disabled={reset.pending}
          onClick={async () => {
            if (await reset.run(info.email))
              toast.show(`Đã gửi liên kết đặt mật khẩu tới ${info.email}.`, 'success')
          }}
        >
          {reset.pending ? 'Đang gửi…' : 'Gửi email đặt mật khẩu'}
        </Button>
      </Card>
    )
  }

  const submit = async (e: FormEvent) => {
    e.preventDefault()
    const next: Errors<PasswordField> = {
      current: !values.current ? 'Vui lòng nhập mật khẩu hiện tại.' : undefined,
      password:
        values.password.length < 8
          ? 'Mật khẩu tối thiểu 8 ký tự.'
          : values.password.length > 72
            ? 'Mật khẩu tối đa 72 ký tự.'
            : values.password === values.current
              ? 'Mật khẩu mới phải khác mật khẩu hiện tại.'
              : undefined,
      confirm: !values.confirm
        ? 'Vui lòng nhập lại mật khẩu mới.'
        : values.confirm !== values.password
          ? 'Mật khẩu nhập lại không khớp.'
          : undefined,
    }
    setErrors(next)
    if (hasErrors(next)) return
    if (BACKEND) stopSessionCheck() // đăng nhập lại để kiểm tra mật khẩu: cookie phiên được ghi mới (cùng tài khoản)
    if (!(await action.run(values.current, values.password, values.confirm))) return
    setValues({ current: '', password: '', confirm: '' })
    toast.show(
      BACKEND ? 'Đã đổi mật khẩu. Các thiết bị khác đã được đăng xuất.' : 'Đã đổi mật khẩu.',
      'success',
    )
  }

  return (
    <Card
      icon="lock"
      title="Mật khẩu"
      description="Đổi mật khẩu cần nhập mật khẩu hiện tại. Đổi xong, các thiết bị khác đang đăng nhập sẽ bị đăng xuất."
    >
      <form onSubmit={submit} noValidate className="flex flex-col gap-4">
        <FormField label="Mật khẩu hiện tại" htmlFor="pw-current" required error={err('current')}>
          <PasswordInput
            id="pw-current"
            inputSize="sm"
            value={values.current}
            onChange={(e) => set('current', e.target.value)}
            invalid={!!err('current')}
          />
        </FormField>
        <div className="grid gap-4 sm:grid-cols-2">
          <FormField
            label="Mật khẩu mới"
            htmlFor="pw-new"
            required
            hint="Tối thiểu 8 ký tự."
            error={err('password')}
          >
            <PasswordInput
              id="pw-new"
              inputSize="sm"
              autoComplete="new-password"
              value={values.password}
              onChange={(e) => set('password', e.target.value)}
              invalid={!!err('password')}
            />
          </FormField>
          <FormField label="Nhập lại mật khẩu mới" htmlFor="pw-confirm" required error={err('confirm')}>
            <PasswordInput
              id="pw-confirm"
              inputSize="sm"
              autoComplete="new-password"
              value={values.confirm}
              onChange={(e) => set('confirm', e.target.value)}
              invalid={!!err('confirm')}
            />
          </FormField>
        </div>
        {apiError && !apiError.field && <p className="text-caption text-danger">{apiError.message}</p>}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <Link href="/forgot-password" className="text-caption font-semibold text-brand hover:underline">
            Quên mật khẩu hiện tại?
          </Link>
          <Button size="sm" type="submit" disabled={action.pending}>
            {action.pending ? 'Đang lưu…' : 'Đổi mật khẩu'}
          </Button>
        </div>
      </form>
    </Card>
  )
}

// ---------------------------------------------------------------- Phiên đăng nhập
function SessionsSection({ info }: { info: SecurityInfo }) {
  const [confirm, setConfirm] = useState(false)
  const action = useAction(signOutEverywhere)

  return (
    <Card
      icon="log-out"
      title="Đăng nhập và thiết bị"
      description="Cách bạn đăng nhập vào UIT Connect. Nghi ngờ người khác đang dùng tài khoản thì đăng xuất khỏi mọi thiết bị rồi đổi mật khẩu."
    >
      <div className="flex flex-wrap gap-2">
        {info.providers.map((p) => (
          <StatusBadge key={p} tone="info">
            {PROVIDER_LABEL[p] ?? p}
          </StatusBadge>
        ))}
      </div>
      {action.error && <p className="mt-3 text-caption text-danger">{action.error.message}</p>}
      <Button variant="danger-outline" size="sm" className="mt-5" onClick={() => setConfirm(true)}>
        Đăng xuất khỏi mọi thiết bị
      </Button>
      <ConfirmDialog
        open={confirm}
        onClose={() => setConfirm(false)}
        onConfirm={async () => {
          if (BACKEND) stopSessionCheck()
          if (!(await action.run())) return setConfirm(false)
          // Phiên đang dùng cũng bị đăng xuất: tải lại hẳn trang đăng nhập
          if (!BACKEND) writeSessionCookie(null)
          window.location.assign('/login')
        }}
        title="Đăng xuất khỏi mọi thiết bị"
        message="Mọi trình duyệt, thiết bị đang đăng nhập tài khoản này (kể cả thiết bị này) sẽ bị đăng xuất. Bạn có chắc không?"
        confirmLabel="Đăng xuất tất cả"
        tone="danger"
        loading={action.pending}
      />
    </Card>
  )
}

// ---------------------------------------------------------------- Quyền riêng tư
function PrivacySection({ info, role }: { info: SecurityInfo; role: Role }) {
  const profileHref = PROFILE_SETTINGS[role]
  const rows: { label: string; who: string }[] = [
    { label: 'Email đăng nhập, mật khẩu', who: 'Chỉ bạn' },
    { label: 'Email liên hệ, số điện thoại trên hồ sơ', who: 'Người đã đăng nhập; khách không thấy' },
    ...(role === 'student'
      ? [{ label: 'Mã số sinh viên', who: 'Người đã đăng nhập; khách không thấy' }]
      : []),
    { label: 'Tên, ảnh đại diện, giới thiệu, bài đăng đã duyệt', who: 'Mọi người' },
    { label: 'Tệp đính kèm của bài đăng', who: 'Theo lựa chọn "Khách xem được" của từng tệp' },
    { label: 'Bài chờ duyệt, bị từ chối, đã ẩn; kết nối', who: 'Bạn, người liên quan và người duyệt bài' },
  ]
  return (
    <Card
      icon="eye"
      title="Quyền riêng tư"
      description="Ai thấy được thông tin nào của bạn trên UIT Connect."
    >
      <dl className="divide-y divide-line-2 rounded-control border border-line">
        {rows.map((r) => (
          <div
            key={r.label}
            className="grid gap-1 px-4 py-3 sm:grid-cols-[minmax(0,1fr)_minmax(0,1fr)] sm:gap-4"
          >
            <dt className="text-body font-medium text-text">{r.label}</dt>
            <dd className="text-body text-text-2">{r.who}</dd>
          </div>
        ))}
      </dl>
      <div className="mt-5 flex flex-col gap-2 text-body text-text-2">
        {profileHref && (
          <p>
            Sửa thông tin công khai ở{' '}
            <Link href={profileHref} className="font-semibold text-brand hover:underline">
              Chỉnh sửa hồ sơ
            </Link>
            .
          </p>
        )}
        <p>
          {info.consentedAt
            ? `Bạn đã đồng ý Điều khoản sử dụng${info.termsVersion ? ` (phiên bản ${info.termsVersion})` : ''} và Chính sách quyền riêng tư${info.privacyVersion ? ` (phiên bản ${info.privacyVersion})` : ''} ngày ${formatDate(info.consentedAt)}.`
            : 'Bạn đã đồng ý Điều khoản sử dụng và Chính sách quyền riêng tư khi đăng ký.'}{' '}
          Xem lại{' '}
          <Link href="/terms" className="font-semibold text-brand hover:underline">
            Điều khoản sử dụng
          </Link>{' '}
          và{' '}
          <Link href="/privacy" className="font-semibold text-brand hover:underline">
            Chính sách quyền riêng tư
          </Link>
          .
        </p>
        <p>Muốn khóa hoặc xóa tài khoản, hãy liên hệ quản trị viên của UIT Connect.</p>
      </div>
    </Card>
  )
}
