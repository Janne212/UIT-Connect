import type { SecurityInfo, Session } from '@/types'
import { getInitials } from '@/components/ui/avatar/avatar'
import { readSessionCookie } from '@/lib/session'
import { delay, newId, read, write } from './mock/db'
import { ApiError } from './errors'
import { facultyOfMajor } from '@/constants/options'
import { isEmail } from '@/lib/validate'
import { BACKEND } from './backend/config'
import { act, call } from './backend/client'
import {
  changeEmailAction,
  changePasswordAction,
  completeSignupAction,
  registerAction,
  requestPasswordResetAction,
  signInAction,
  signOutAction,
  signOutEverywhereAction,
  startOAuthAction,
  updatePasswordAction,
  type OAuthProvider,
} from '@/server/bridge/actions'

export { ApiError }
export type { OAuthProvider }

/** S-07: phiên hiện tại của trình duyệt. Cookie phiên dùng chung mọi tab nên có thể khác phiên lúc tải trang */
export async function getCurrentSession(): Promise<Session | null> {
  if (BACKEND) return call('session')
  return readSessionCookie()
}

/** Đăng nhập. Trả về phiên nếu đúng email + mật khẩu. */
export async function login(email: string, password: string): Promise<Session> {
  // L-23: chế độ BACKEND trả một câu chung "Email hoặc mật khẩu không đúng" (không lộ email nào đã đăng ký)
  if (BACKEND) return act(signInAction(email, password), { refresh: false })
  await delay(null, 300)
  const acc = read().accounts.find((a) => a.email.toLowerCase() === email.trim().toLowerCase())
  // L-23: một câu chung cho cả hai trường hợp, không cho người ngoài dò email nào đã đăng ký
  if (!acc || acc.password !== password) throw new ApiError('Email hoặc mật khẩu không đúng.')
  if (acc.active === false) throw new ApiError('Tài khoản đã bị khóa. Hãy liên hệ quản trị viên.')
  return { userId: acc.id, role: acc.role }
}

function ensureEmailFree(email: string) {
  if (read().accounts.some((a) => a.email.toLowerCase() === email.trim().toLowerCase())) {
    throw new ApiError('Email này đã được đăng ký.', 'email')
  }
}

export interface RegisterStudentInput {
  name: string
  email: string
  /** L-09: ngành; khoa suy ra theo ngành */
  major: string
  cohort: string
  phone: string
  password: string
}

/**
 * Chế độ BACKEND: đăng ký xong đã đăng nhập luôn (C-04, thay C-03), trả `session`.
 * confirm = project bật xác nhận email: chưa có phiên, phải mở email xác nhận rồi mới đăng nhập.
 */
export async function registerStudentAccount(input: RegisterStudentInput) {
  // L-09: gửi ngành, database tự gán khoa theo bảng "Major" (không cần đổi tên khoa như trước)
  return act(registerAction({ role: 'student', ...input }), { refresh: false })
}

export async function registerCompanyAccount(input: RegisterCompanyInput) {
  return act(registerAction({ role: 'company', ...input }), { refresh: false })
}

export async function logout() {
  if (BACKEND) await act(signOutAction(), { refresh: false })
}

export async function registerStudent(input: RegisterStudentInput): Promise<Session> {
  await delay(null, 300)
  ensureEmailFree(input.email)
  const id = newId('s')
  write((db) => {
    db.accounts.push({ id, role: 'student', email: input.email.trim(), password: input.password, createdAt: new Date().toISOString() })
    const faculty = facultyOfMajor(input.major)
    db.students.push({
      id,
      name: input.name.trim(),
      faculty,
      major: input.major,
      cohort: input.cohort,
      headline: `Sinh viên ngành ${input.major}`,
      email: input.email.trim(),
      phone: input.phone,
      portfolio: '',
      github: '',
      bio: [],
      skills: { languages: [], tools: [], foreign: [] },
      experiences: [],
      achievements: [],
    })
  })
  return { userId: id, role: 'student' }
}

export interface RegisterCompanyInput {
  name: string
  /** L-08: họ tên người đại diện */
  representative: string
  email: string
  phone: string
  website: string
  password: string
}

export async function registerCompany(input: RegisterCompanyInput): Promise<Session> {
  await delay(null, 300)
  ensureEmailFree(input.email)
  const id = newId('c')
  write((db) => {
    db.accounts.push({ id, role: 'company', email: input.email.trim(), password: input.password, createdAt: new Date().toISOString() })
    db.companies.push({
      id,
      name: input.name.trim(),
      legalName: input.name.trim(),
      shortName: getInitials(input.name).slice(0, 3),
      tagline: `Doanh nghiệp · Hợp tác cùng UIT từ ${new Date().getFullYear()}`,
      email: input.email.trim(),
      phone: input.phone,
      website: input.website,
      about: [],
      capabilities: [],
      directions: [],
      representative: { name: input.representative.trim(), email: '', phone: '', website: '' },
      partnerSince: String(new Date().getFullYear()),
    })
  })
  return { userId: id, role: 'company' }
}

/* ------------------------------------------------------------------ */
/* L-14: đăng nhập bằng Google / Apple                                 */
/* ------------------------------------------------------------------ */

/** Thông tin Google / Apple trả về (chế độ dữ liệu mẫu: người dùng tự nhập trong popup giả lập) */
export interface OAuthProfile {
  provider: OAuthProvider
  email: string
  name: string
}

/** Chế độ BACKEND: mở trang đăng nhập của Google / Apple (quay về /auth/callback, rồi về `next`) */
export async function startOAuth(provider: OAuthProvider, next?: string | null) {
  const url = await act(startOAuthAction(provider, next), { refresh: false })
  window.location.assign(url)
}

/**
 * Chế độ dữ liệu mẫu: giả lập Google / Apple. Email đã có tài khoản thì đăng nhập luôn; chưa có thì phải hoàn tất đăng
 * ký (chọn vai trò, điền thông tin) như chế độ BACKEND.
 */
export async function mockOAuthSignIn(profile: OAuthProfile): Promise<{ session: Session } | { pending: OAuthProfile }> {
  await delay(null, 300)
  const acc = read().accounts.find((a) => a.email.toLowerCase() === profile.email.trim().toLowerCase())
  if (!acc) return { pending: { ...profile, email: profile.email.trim(), name: profile.name.trim() } }
  if (acc.active === false) throw new ApiError('Tài khoản đã bị khóa. Hãy liên hệ quản trị viên.')
  return { session: { userId: acc.id, role: acc.role } }
}

export interface CompleteSignupInput {
  role: 'student' | 'company'
  /** SV: họ tên; DN: tên doanh nghiệp */
  name: string
  representative?: string
  phone: string
  major?: string
  cohort?: string
  website?: string
  /** Chỉ dùng ở chế độ dữ liệu mẫu (BACKEND lấy email từ phiên Google / Apple) */
  oauth?: OAuthProfile
}

/** Hoàn tất đăng ký sau Google / Apple: chọn vai trò và điền thông tin còn thiếu. Trả phiên đăng nhập. */
export async function completeSignup(input: CompleteSignupInput): Promise<Session> {
  if (BACKEND) {
    const { oauth: _oauth, ...rest } = input
    return act(completeSignupAction(rest), { refresh: false })
  }
  if (!input.oauth) throw new ApiError('Phiên đăng nhập đã hết hạn. Hãy đăng nhập lại bằng Google / Apple.')
  const password = newId('oauth') // tài khoản Google / Apple không có mật khẩu dùng được
  const session =
    input.role === 'student'
      ? await registerStudent({
          name: input.name,
          email: input.oauth.email,
          major: input.major ?? '',
          cohort: input.cohort ?? '',
          phone: input.phone,
          password,
        })
      : await registerCompany({
          name: input.name,
          representative: input.representative ?? '',
          email: input.oauth.email,
          phone: input.phone,
          website: input.website ?? '',
          password,
        })
  const provider = input.oauth.provider
  write((db) => {
    const acc = db.accounts.find((a) => a.id === session.userId)
    if (acc) acc.provider = provider
  })
  return session
}

/** Gửi email khôi phục mật khẩu (giả lập: chỉ kiểm tra email có tồn tại) */
export async function requestPasswordReset(email: string) {
  if (BACKEND) return act(requestPasswordResetAction(email), { refresh: false })
  await delay(null, 300)
  const exists = read().accounts.some((a) => a.email.toLowerCase() === email.trim().toLowerCase())
  if (!exists) throw new ApiError('Không tìm thấy tài khoản với email này.', 'email')
  return true
}

/**
 * L-12: đặt mật khẩu mới từ liên kết trong email khôi phục (trang /reset-password).
 * Chế độ Supabase: liên kết mở phiên tạm qua /auth/confirm; đổi xong server đăng xuất để đăng nhập lại bằng mật khẩu
 * mới. Chế độ dữ liệu mẫu không có email: trang "Đã gửi email khôi phục" mở thẳng /reset-password?email=… (`email`).
 */
export async function updatePassword(password: string, confirm: string, email?: string | null) {
  if (BACKEND) return act(updatePasswordAction(password, confirm), { refresh: false })
  await delay(null, 300)
  if (password.length < 8) throw new ApiError('Mật khẩu tối thiểu 8 ký tự.', 'password')
  if (password !== confirm) throw new ApiError('Mật khẩu nhập lại không khớp.', 'confirm')
  const acc = email ? read().accounts.find((a) => a.email.toLowerCase() === email.trim().toLowerCase()) : undefined
  if (!acc) throw new ApiError('Liên kết đặt lại mật khẩu không hợp lệ hoặc đã hết hạn. Hãy yêu cầu lại.')
  if (acc.password === password) throw new ApiError('Mật khẩu mới phải khác mật khẩu cũ.', 'password')
  write((db) => {
    const a = db.accounts.find((x) => x.id === acc.id)
    if (a) a.password = password
  })
  return true as const
}

// ---------------------------------------------------------------- U-88: Bảo mật và riêng tư (/settings/security)

/** Tài khoản đang đăng nhập (chế độ dữ liệu mẫu) */
async function mockMe() {
  const session = readSessionCookie()
  const acc = session ? read().accounts.find((a) => a.id === session.userId) : undefined
  if (!acc) throw new ApiError('Vui lòng đăng nhập để tiếp tục')
  return acc
}

/** Email đăng nhập, cách đăng nhập, điều khoản đã đồng ý của chính người dùng */
export async function getSecurityInfo(): Promise<SecurityInfo> {
  if (BACKEND) return call('securityInfo')
  const acc = await delay(await mockMe(), 150)
  return {
    email: acc.email,
    providers: acc.provider ? [acc.provider] : ['email'],
    hasPassword: !acc.provider,
    consentedAt: acc.createdAt,
  }
}

/** Đổi mật khẩu: nhập mật khẩu hiện tại; đổi xong các thiết bị khác bị đăng xuất (chế độ Supabase) */
export async function changePassword(current: string, password: string, confirm: string) {
  if (BACKEND) return act(changePasswordAction(current, password, confirm), { refresh: false })
  const acc = await delay(await mockMe(), 300)
  if (!current) throw new ApiError('Vui lòng nhập mật khẩu hiện tại', 'current')
  if (password.length < 8) throw new ApiError('Mật khẩu tối thiểu 8 ký tự', 'password')
  if (password.length > 72) throw new ApiError('Mật khẩu tối đa 72 ký tự', 'password')
  if (password !== confirm) throw new ApiError('Mật khẩu nhập lại không khớp', 'confirm')
  if (acc.provider) throw new ApiError('Tài khoản đăng nhập bằng Google / Apple chưa có mật khẩu.')
  if (acc.password !== current) throw new ApiError('Mật khẩu hiện tại không đúng', 'current')
  if (password === current) throw new ApiError('Mật khẩu mới phải khác mật khẩu hiện tại', 'password')
  write((db) => {
    const a = db.accounts.find((x) => x.id === acc.id)
    if (a) a.password = password
  })
  return true as const
}

/**
 * Đổi email đăng nhập. Chế độ Supabase: gửi liên kết xác nhận tới email cũ và email mới (`pending: true`), mở đủ hai
 * liên kết mới đổi. Chế độ dữ liệu mẫu không có email: đổi ngay (`pending: false`).
 */
export async function changeEmail(email: string, current: string): Promise<{ pending: boolean; email: string }> {
  if (BACKEND) return act(changeEmailAction(email, current), { refresh: false })
  const acc = await delay(await mockMe(), 300)
  const next = email.trim().toLowerCase()
  if (!isEmail(next)) throw new ApiError('Email mới không hợp lệ', 'email')
  if (next === acc.email.toLowerCase()) throw new ApiError('Email mới trùng email đang dùng', 'email')
  if (!acc.provider && acc.password !== current) {
    throw new ApiError(current ? 'Mật khẩu hiện tại không đúng' : 'Vui lòng nhập mật khẩu hiện tại', 'current')
  }
  ensureEmailFree(next)
  write((db) => {
    const a = db.accounts.find((x) => x.id === acc.id)
    if (a) a.email = next
  })
  return { pending: false, email: next }
}

/** Đăng xuất khỏi mọi thiết bị, kể cả thiết bị đang dùng (người gọi chuyển về trang đăng nhập) */
export async function signOutEverywhere() {
  if (BACKEND) return act(signOutEverywhereAction(), { refresh: false })
  await delay(null, 200)
  return true as const
}

/** Danh sách tài khoản test (chỉ dùng cho thanh đổi vai trò khi chạy dev) */
export function listDemoAccounts() {
  if (BACKEND) return []
  return read().accounts
}
