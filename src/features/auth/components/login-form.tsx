'use client'

import Link from 'next/link'
import { useState, type FormEvent } from 'react'
import { useRouter, useSearchParams } from 'next/navigation'
import Button from '@/components/ui/button/button'
import Checkbox from '@/components/ui/checkbox/checkbox'
import FormField from '@/components/ui/formfield/formfield'
import PasswordInput from '@/components/ui/input/password'
import TextInput from '@/components/ui/input/text'
import Modal from '@/components/ui/modal/modal'
import { useToast } from '@/components/ui/toast/toast'
import { ApiError, login, mockOAuthSignIn, startOAuth, type OAuthProvider } from '@/api/auth'
import { BACKEND } from '@/api/backend/config'
import { COMPLETE_SIGNUP_PATH } from '@/constants/roles'
import { useAction } from '@/hooks/use-api'
import { useSession } from '@/hooks/use-session'
import { hasErrors, isEmail, type Errors } from '@/lib/validate'
import PostGateNotice from './post-gate-notice'

type Field = 'email' | 'password'

const PROVIDER_LABEL: Record<OAuthProvider, string> = { google: 'Google', apple: 'Apple' }

/** Lỗi do /auth/callback chuyển về (L-14) */
const CALLBACK_ERROR: Record<string, string> = {
  oauth: 'Không đăng nhập được bằng Google / Apple. Hãy thử lại.',
  locked: 'Tài khoản đã bị khóa. Hãy liên hệ quản trị viên.',
}

/** Form đăng nhập (Figma: 4. Đăng nhập) - Luồng 2 */
export default function LoginForm() {
  const params = useSearchParams()
  const { signIn } = useSession()
  const toast = useToast()
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [remember, setRemember] = useState(true)
  const [errors, setErrors] = useState<Errors<Field>>({})
  const action = useAction(login)
  const nextPath = params.get('next')
  const router = useRouter()
  // L-14: đang mở trang đăng nhập của Google / Apple (khóa hai nút)
  const [oauthBusy, setOauthBusy] = useState<OAuthProvider | null>(null)
  // Chế độ dữ liệu mẫu: popup giả lập Google / Apple
  const [mockProvider, setMockProvider] = useState<OAuthProvider | null>(null)
  const [mockProfile, setMockProfile] = useState({ email: '', name: '' })
  const [mockError, setMockError] = useState('')
  const callbackError = CALLBACK_ERROR[params.get('error') ?? '']

  const oauth = async (provider: OAuthProvider) => {
    if (!BACKEND) {
      setMockProvider(provider)
      setMockProfile({ email: '', name: '' })
      setMockError('')
      return
    }
    setOauthBusy(provider)
    try {
      await startOAuth(provider, params.get('next'))
      // thành công thì trình duyệt đã chuyển sang Google / Apple: giữ nút khóa
    } catch (e) {
      setOauthBusy(null)
      toast.show(e instanceof Error ? e.message : 'Có lỗi xảy ra, vui lòng thử lại', 'danger')
    }
  }

  const submitMock = async (e: FormEvent) => {
    e.preventDefault()
    if (!mockProvider) return
    if (!isEmail(mockProfile.email)) return setMockError('Email không hợp lệ.')
    setOauthBusy(mockProvider)
    try {
      const res = await mockOAuthSignIn({ provider: mockProvider, ...mockProfile })
      if ('session' in res) return signIn(res.session, { remember, next: params.get('next') })
      const q = new URLSearchParams({ type: 'student', provider: mockProvider, email: res.pending.email, name: res.pending.name })
      router.push(`${COMPLETE_SIGNUP_PATH}?${q}`)
    } catch (err) {
      setOauthBusy(null)
      setMockError(err instanceof Error ? err.message : 'Có lỗi xảy ra, vui lòng thử lại')
    }
  }

  const submit = async (e: FormEvent) => {
    e.preventDefault()
    const next: Errors<Field> = {
      email: !email.trim() ? 'Vui lòng nhập email.' : !isEmail(email) ? 'Email không hợp lệ.' : undefined,
      password: !password ? 'Vui lòng nhập mật khẩu.' : undefined,
    }
    setErrors(next)
    if (hasErrors(next)) return
    const session = await action.run(email, password)
    if (session) {
      signIn(session, { remember, next: nextPath })
    }
  }

  const apiError = action.error as ApiError | null
  const fieldError = (f: Field) => errors[f] ?? (apiError?.field === f ? apiError.message : undefined)

  return (
    <form onSubmit={submit} noValidate className="flex flex-col gap-4">
      <PostGateNotice next={nextPath}>Đăng nhập để xem chi tiết bài đăng.</PostGateNotice>
      <FormField label="Email" htmlFor="email" required error={fieldError('email')}>
        <TextInput
          id="email"
          type="email"
          autoComplete="email"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          invalid={!!fieldError('email')}
          placeholder="24521981@gm.uit.edu.vn"
        />
      </FormField>
      <FormField
        label="Mật khẩu"
        htmlFor="password"
        required
        labelAction={<Link href="/forgot-password">Quên mật khẩu?</Link>}
        error={fieldError('password')}
      >
        <PasswordInput
          id="password"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          invalid={!!fieldError('password')}
        />
      </FormField>
      <Checkbox
        label="Ghi nhớ đăng nhập trên thiết bị này"
        checked={remember}
        onChange={(e) => setRemember(e.target.checked)}
      />
      {apiError && !apiError.field && <p className="text-caption text-danger">{apiError.message}</p>}
      {!apiError && callbackError && <p className="text-caption text-danger">{callbackError}</p>}
      <Button type="submit" fullWidth disabled={action.pending}>
        {action.pending ? 'Đang đăng nhập…' : 'Đăng nhập'}
      </Button>

      <div className="flex items-center gap-3 text-caption text-muted">
        <span className="h-px flex-1 bg-line" />
        hoặc tiếp tục với
        <span className="h-px flex-1 bg-line" />
      </div>
      <div className="grid grid-cols-2 gap-3">
        <Button
          variant="secondary"
          disabled={!!oauthBusy}
          onClick={() => void oauth('google')}
          leftIcon={<span className="font-bold text-[#4285F4]">G</span>}
        >
          Google
        </Button>
        <Button
          variant="secondary"
          disabled={!!oauthBusy}
          onClick={() => void oauth('apple')}
          leftIcon={
            <svg aria-hidden="true" viewBox="0 0 24 24" width="16" height="16" fill="currentColor">
              <path d="M16.37 12.6c-.02-2.2 1.8-3.26 1.88-3.31-1.03-1.5-2.62-1.7-3.18-1.73-1.35-.14-2.64.8-3.33.8-.69 0-1.74-.78-2.87-.76-1.47.02-2.83.86-3.59 2.18-1.53 2.66-.39 6.6 1.1 8.76.73 1.06 1.6 2.24 2.73 2.2 1.1-.04 1.51-.71 2.84-.71 1.32 0 1.7.71 2.86.69 1.18-.02 1.93-1.07 2.65-2.13.84-1.22 1.18-2.41 1.2-2.47-.03-.01-2.29-.88-2.31-3.49zM14.2 6.13c.6-.73 1.01-1.75.9-2.76-.87.04-1.92.58-2.54 1.31-.56.64-1.05 1.68-.92 2.67.97.08 1.96-.49 2.56-1.22z" />
            </svg>
          }
        >
          Apple
        </Button>
      </div>
      {/* U-42: giữ trang đích khi chuyển sang đăng ký */}
      <p className="text-center text-body text-text-2">
        Chưa có tài khoản?{' '}
        <Link
          href={nextPath ? `/register/student?next=${encodeURIComponent(nextPath)}` : '/register/student'}
          className="font-semibold text-brand hover:underline"
        >
          Đăng ký
        </Link>
      </p>

      {/* L-14 (dữ liệu mẫu): giả lập tài khoản Google / Apple trả về */}
      <Modal
        open={!!mockProvider}
        onClose={() => {
          setMockProvider(null)
          setOauthBusy(null)
        }}
        size="md"
        title={mockProvider ? `Đăng nhập bằng ${PROVIDER_LABEL[mockProvider]} (giả lập)` : undefined}
      >
        <div className="flex flex-col gap-4">
          <p className="text-body text-text-2">
            Chế độ dữ liệu mẫu không gọi {mockProvider ? PROVIDER_LABEL[mockProvider] : ''} thật. Nhập email và họ tên
            mà tài khoản đó trả về: email đã đăng ký thì đăng nhập luôn, email mới thì chuyển sang bước hoàn tất đăng ký.
          </p>
          <FormField label="Email" htmlFor="oauth-email" required error={mockError || undefined}>
            <TextInput
              id="oauth-email"
              type="email"
              value={mockProfile.email}
              onChange={(e) => setMockProfile((p) => ({ ...p, email: e.target.value }))}
              invalid={!!mockError}
              placeholder="ban@gmail.com"
            />
          </FormField>
          <FormField label="Họ tên" htmlFor="oauth-name">
            <TextInput
              id="oauth-name"
              value={mockProfile.name}
              onChange={(e) => setMockProfile((p) => ({ ...p, name: e.target.value }))}
              placeholder="Nguyễn Văn An"
            />
          </FormField>
          <Button type="button" fullWidth disabled={!!oauthBusy && !mockError} onClick={(e) => void submitMock(e)}>
            {oauthBusy && !mockError ? 'Đang đăng nhập…' : 'Tiếp tục'}
          </Button>
        </div>
      </Modal>
    </form>
  )
}
