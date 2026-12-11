'use client'

import Link from 'next/link'
import { useState, useSyncExternalStore, type FormEvent } from 'react'
import AccountTypeSelector, { type AccountType } from '@/components/ui/auth-layout/account-type-selector'
import Button from '@/components/ui/button/button'
import Checkbox from '@/components/ui/checkbox/checkbox'
import FormField from '@/components/ui/formfield/formfield'
import PasswordInput from '@/components/ui/input/password'
import Select from '@/components/ui/input/select'
import TextInput from '@/components/ui/input/text'
import {
  ApiError,
  completeSignup,
  registerCompany,
  registerCompanyAccount,
  registerStudent,
  registerStudentAccount,
  type OAuthProfile,
} from '@/api/auth'
import { BACKEND } from '@/api/backend/config'
import { COHORT_OPTIONS, MAJOR_OPTIONS, facultyOfMajor } from '@/constants/options'
import { useAction } from '@/hooks/use-api'
import { useSession } from '@/hooks/use-session'
import { hasErrors, isEmail, isPhone, isUrl, type Errors } from '@/lib/validate'

type Field =
  'name' | 'representative' | 'email' | 'major' | 'cohort' | 'phone' | 'website' | 'password' | 'agree'

const noSubscribe = () => () => {}
const readNext = () => new URLSearchParams(window.location.search).get('next')

/**
 * Form đăng ký (Figma: 2. Đăng ký SV, 3. Đăng ký DN) - Luồng 1.
 * L-08: DN nhập thêm họ tên người đại diện. L-09: SV chọn ngành, khoa tự suy ra theo ngành.
 * L-14: `complete` = hoàn tất đăng ký sau khi đăng nhập lần đầu bằng Google / Apple (không có ô email, mật khẩu).
 */
export default function RegisterForm({
  type: initialType,
  complete,
}: {
  type: AccountType
  complete?: { email: string; name: string; oauth?: OAuthProfile; switchHref: (type: AccountType) => string }
}) {
  // U-71: đổi Sinh viên / Doanh nghiệp ngay trong form (không tải trang khác): công tắc trượt liền, chữ đã nhập giữ nguyên
  const [type, setType] = useState<AccountType>(initialType)
  const isStudent = type === 'student'
  const { signIn } = useSession()
  // U-42: trang đích sau khi đăng ký (khách bấm "Tạo tài khoản" ở popup "Đăng nhập để xem chi tiết"). Đọc sau khi
  // hydrate thay vì useSearchParams để trang đăng ký vẫn vẽ sẵn ở server (không cần bọc Suspense)
  const nextPath = useSyncExternalStore(noSubscribe, readNext, () => null)
  const [form, setForm] = useState({
    // Google / Apple trả họ tên: điền sẵn vào ô họ tên (SV) / người đại diện (DN)
    name: complete && type === 'student' ? complete.name : '',
    representative: complete && type === 'company' ? complete.name : '',
    email: complete?.email ?? '',
    major: '',
    cohort: 'K2024',
    phone: '',
    website: '',
    password: '',
    agree: false,
  })
  const [errors, setErrors] = useState<Errors<Field>>({})
  // Đăng ký xong, đang chuyển trang: giữ nút khóa để không gửi lần hai
  const [leaving, setLeaving] = useState(false)
  // Chế độ BACKEND (C-04, thay C-03): đăng ký xong đã đăng nhập, vào trang chính của vai trò như chế độ dữ liệu mẫu (U-11).
  // Project bật xác nhận email thì chưa có phiên: về trang chủ kèm hướng dẫn mở email xác nhận.
  const backendAction = useAction(async () => {
    const res = isStudent
      ? await registerStudentAccount({
          name: form.name,
          email: form.email,
          major: form.major,
          cohort: form.cohort,
          phone: form.phone,
          password: form.password,
        })
      : await registerCompanyAccount({
          name: form.name,
          representative: form.representative,
          email: form.email,
          phone: form.phone,
          website: form.website,
          password: form.password,
        })
    if (res.session) return res.session
    window.location.assign('/?registered=confirm')
    return null
  })
  const mockAction = useAction(async () =>
    isStudent
      ? registerStudent({
          name: form.name,
          email: form.email,
          major: form.major,
          cohort: form.cohort,
          phone: form.phone,
          password: form.password,
        })
      : registerCompany({
          name: form.name,
          representative: form.representative,
          email: form.email,
          phone: form.phone,
          website: form.website,
          password: form.password,
        }),
  )
  const completeAction = useAction(async () =>
    completeSignup({
      role: type,
      name: form.name,
      representative: form.representative,
      phone: form.phone,
      major: form.major,
      cohort: form.cohort,
      website: form.website,
      oauth: complete?.oauth,
    }),
  )
  const action = complete ? completeAction : BACKEND ? backendAction : mockAction

  const set = <K extends keyof typeof form>(key: K, value: (typeof form)[K]) =>
    setForm((f) => ({ ...f, [key]: value }))

  const submit = async (e: FormEvent) => {
    e.preventDefault()
    const next: Errors<Field> = {
      name: !form.name.trim()
        ? isStudent
          ? 'Vui lòng nhập họ và tên.'
          : 'Vui lòng nhập tên doanh nghiệp.'
        : undefined,
      representative:
        !isStudent && !form.representative.trim() ? 'Vui lòng nhập họ tên người đại diện.' : undefined,
      email: complete
        ? undefined
        : !form.email.trim()
          ? 'Vui lòng nhập email.'
          : !isEmail(form.email)
            ? 'Email không hợp lệ.'
            : undefined,
      major: isStudent && !form.major ? 'Vui lòng chọn ngành.' : undefined,
      phone: !isPhone(form.phone) ? 'Số điện thoại không hợp lệ.' : undefined,
      website: !isStudent && !isUrl(form.website) ? 'Website không hợp lệ.' : undefined,
      password: !complete && form.password.length < 8 ? 'Mật khẩu tối thiểu 8 ký tự.' : undefined,
      agree: !form.agree ? 'Bạn cần đồng ý với quy chế để tiếp tục.' : undefined,
    }
    setErrors(next)
    if (hasErrors(next)) return
    const session = await action.run()
    if (session) {
      setLeaving(true)
      // U-11: đăng ký xong vào thẳng trang chính của vai trò (SV: Bài toán doanh nghiệp, DN: Sản phẩm sinh viên),
      // không qua trang hồ sơ / trang giới thiệu / đăng nhập nữa. U-42: có `next` (bài đang xem) thì quay lại bài đó
      signIn(session, { welcome: 'new', next: nextPath })
    }
  }

  const apiError = action.error as ApiError | null
  const err = (f: Field) => errors[f] ?? (apiError?.field === f ? apiError.message : undefined)

  return (
    <form onSubmit={submit} noValidate className="flex flex-col gap-4">
      {/* U-70: bỏ dòng báo "Đăng nhập / Tạo tài khoản để xem chi tiết bài đăng" (popup ở trang bài đã báo lý do) */}
      <AccountTypeSelector
        value={type}
        next={nextPath}
        hrefFor={complete?.switchHref}
        onSelect={(t, href) => {
          setType(t)
          setErrors({})
          action.setError(null)
          // Google / Apple: họ tên điền sẵn vào ô họ tên (SV) / người đại diện (DN) nếu ô đó còn trống
          if (complete)
            setForm((f) =>
              t === 'company'
                ? {
                    ...f,
                    // ô Tên doanh nghiệp không giữ họ tên cá nhân điền sẵn
                    name: f.name === complete.name ? '' : f.name,
                    representative: f.representative || complete.name,
                  }
                : { ...f, name: f.name || complete.name },
            )
          // đổi địa chỉ, tiêu đề tab theo loại (tải lại trang vẫn đúng form); Next đồng bộ history với router
          window.history.replaceState(null, '', href)
          if (!complete) document.title = t === 'student' ? 'Đăng ký sinh viên' : 'Đăng ký doanh nghiệp'
        }}
      />
      <FormField
        label={isStudent ? 'Họ và tên' : 'Tên doanh nghiệp'}
        htmlFor="name"
        required
        error={err('name')}
      >
        <TextInput
          id="name"
          autoComplete={isStudent ? 'name' : 'organization'}
          value={form.name}
          onChange={(e) => set('name', e.target.value)}
          invalid={!!err('name')}
          placeholder={isStudent ? 'Nguyễn Thị Vân' : 'Công ty TNHH FPT Software'}
        />
      </FormField>
      {/* U-78: ô riêng của từng loại hiện dần khi đổi công tắc (không bật ra cứng) */}
      {!isStudent && (
        <FormField
          className="animate-fade-in"
          label="Họ tên người đại diện"
          htmlFor="representative"
          required
          error={err('representative')}
        >
          <TextInput
            id="representative"
            autoComplete="name"
            value={form.representative}
            onChange={(e) => set('representative', e.target.value)}
            invalid={!!err('representative')}
            placeholder="Trần Minh Quân"
          />
        </FormField>
      )}
      <FormField
        label="Email"
        htmlFor="email"
        required={!complete}
        hint={complete ? 'Email của tài khoản Google / Apple, không đổi được.' : undefined}
        error={err('email')}
      >
        <TextInput
          id="email"
          type="email"
          autoComplete="email"
          value={form.email}
          onChange={(e) => set('email', e.target.value)}
          invalid={!!err('email')}
          disabled={!!complete}
          placeholder={isStudent ? '24521981@gm.uit.edu.vn' : 'quan.tran@fsoft.com.vn'}
        />
      </FormField>
      {isStudent && (
        <div className="grid animate-fade-in gap-4 sm:grid-cols-[1.3fr_1fr]">
          <FormField
            label="Ngành"
            htmlFor="major"
            required
            hint={form.major ? `Thuộc khoa ${facultyOfMajor(form.major)}.` : undefined}
            error={err('major')}
          >
            <Select
              id="major"
              options={MAJOR_OPTIONS}
              placeholder="Chọn ngành"
              value={form.major}
              onChange={(e) => set('major', e.target.value)}
              invalid={!!err('major')}
            />
          </FormField>
          <FormField label="Khóa" htmlFor="cohort">
            <Select
              id="cohort"
              options={COHORT_OPTIONS}
              value={form.cohort}
              onChange={(e) => set('cohort', e.target.value)}
            />
          </FormField>
        </div>
      )}
      <FormField
        label={isStudent ? 'Số điện thoại liên hệ' : 'Số điện thoại'}
        htmlFor="phone"
        hint={isStudent ? 'Dùng để doanh nghiệp liên hệ khi kết nối được chấp nhận.' : undefined}
        error={err('phone')}
      >
        <TextInput
          id="phone"
          type="tel"
          autoComplete="tel"
          value={form.phone}
          onChange={(e) => set('phone', e.target.value)}
          invalid={!!err('phone')}
          placeholder="Số điện thoại"
        />
      </FormField>
      {!isStudent && (
        <FormField className="animate-fade-in" label="Website" htmlFor="website" error={err('website')}>
          <TextInput
            id="website"
            value={form.website}
            onChange={(e) => set('website', e.target.value)}
            invalid={!!err('website')}
            placeholder="https://"
          />
        </FormField>
      )}
      {!complete && (
        <FormField
          label="Mật khẩu"
          htmlFor="password"
          required
          hint="Tối thiểu 8 ký tự."
          error={err('password')}
        >
          <PasswordInput
            id="password"
            autoComplete="new-password"
            value={form.password}
            onChange={(e) => set('password', e.target.value)}
            invalid={!!err('password')}
          />
        </FormField>
      )}
      <div className="border-t border-line pt-3">
        <Checkbox
          checked={form.agree}
          onChange={(e) => set('agree', e.target.checked)}
          label={
            <>
              Tôi đồng ý với{' '}
              <Link href="/terms" target="_blank" className="font-semibold text-brand hover:underline">
                quy chế hoạt động
              </Link>{' '}
              và{' '}
              <Link href="/privacy" target="_blank" className="font-semibold text-brand hover:underline">
                chính sách dữ liệu
              </Link>
              .
            </>
          }
        />
        {err('agree') && <p className="mt-1 text-caption text-danger">{err('agree')}</p>}
      </div>
      {apiError && !apiError.field && <p className="text-caption text-danger">{apiError.message}</p>}
      <Button type="submit" fullWidth disabled={action.pending || leaving}>
        {action.pending
          ? 'Đang tạo tài khoản…'
          : leaving
            ? 'Đang đăng nhập…'
            : complete
              ? 'Hoàn tất đăng ký'
              : 'Đăng ký'}
      </Button>
      {!complete && (
        <p className="text-center text-body text-text-2">
          Đã có tài khoản?{' '}
          <Link
            href={nextPath ? `/login?next=${encodeURIComponent(nextPath)}` : '/login'}
            className="font-semibold text-brand hover:underline"
          >
            Đăng nhập
          </Link>
        </p>
      )}
    </form>
  )
}
