import type { Session } from '@/types'
import { getInitials } from '@/components/ui/avatar/avatar'
import { readSessionCookie } from '@/lib/session'
import { delay, newId, read, write } from './mock/db'
import { ApiError } from './errors'
import { BACKEND } from './backend/config'
import { FACULTY_DB_NAME } from '@/constants/options'
import { act, call } from './backend/client'
import { registerAction, requestPasswordResetAction, signInAction, signOutAction } from '@/server/bridge/actions'

export { ApiError }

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
  faculty: string
  cohort: string
  phone: string
  password: string
}

/**
 * Chế độ BACKEND: đăng ký xong đã đăng nhập luôn (C-04, thay C-03), trả `session`.
 * confirm = project bật xác nhận email: chưa có phiên, phải mở email xác nhận rồi mới đăng nhập.
 */
export async function registerStudentAccount(input: RegisterStudentInput) {
  // database còn tên cũ ở hai khoa: đổi sang tên đó để lớp nối tra được mã khoa
  const faculty = FACULTY_DB_NAME[input.faculty] ?? input.faculty
  return act(registerAction({ role: 'student', ...input, faculty }), { refresh: false })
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
    db.accounts.push({ id, role: 'student', email: input.email.trim(), password: input.password })
    db.students.push({
      id,
      name: input.name.trim(),
      faculty: input.faculty,
      cohort: input.cohort,
      headline: `Sinh viên ${input.faculty}`,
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
    db.accounts.push({ id, role: 'company', email: input.email.trim(), password: input.password })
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
      representative: { name: '', email: '', phone: '', website: '' },
      partnerSince: String(new Date().getFullYear()),
    })
  })
  return { userId: id, role: 'company' }
}

/** Gửi email khôi phục mật khẩu (giả lập: chỉ kiểm tra email có tồn tại) */
export async function requestPasswordReset(email: string) {
  if (BACKEND) return act(requestPasswordResetAction(email), { refresh: false })
  await delay(null, 300)
  const exists = read().accounts.some((a) => a.email.toLowerCase() === email.trim().toLowerCase())
  if (!exists) throw new ApiError('Không tìm thấy tài khoản với email này.', 'email')
  return true
}

/** Danh sách tài khoản test (chỉ dùng cho thanh đổi vai trò khi chạy dev) */
export function listDemoAccounts() {
  if (BACKEND) return []
  return read().accounts
}
