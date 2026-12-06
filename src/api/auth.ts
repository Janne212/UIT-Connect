import type { Session } from '@/types'
import { getInitials } from '@/components/ui/avatar/avatar'
import { delay, newId, read, write } from './mock/db'

export class ApiError extends Error {
  constructor(
    message: string,
    /** Tên ô nhập bị lỗi (để hiện lỗi đúng chỗ) */
    public field?: string,
  ) {
    super(message)
  }
}

/** Đăng nhập. Trả về phiên nếu đúng email + mật khẩu. */
export async function login(email: string, password: string): Promise<Session> {
  await delay(null, 300)
  const acc = read().accounts.find((a) => a.email.toLowerCase() === email.trim().toLowerCase())
  if (!acc) throw new ApiError('Email chưa được đăng ký trên UIT Connect.', 'email')
  if (acc.password !== password) throw new ApiError('Mật khẩu không đúng.', 'password')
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
  await delay(null, 300)
  const exists = read().accounts.some((a) => a.email.toLowerCase() === email.trim().toLowerCase())
  if (!exists) throw new ApiError('Không tìm thấy tài khoản với email này.', 'email')
  return true
}

/** Danh sách tài khoản test (chỉ dùng cho thanh đổi vai trò khi chạy dev) */
export function listDemoAccounts() {
  return read().accounts
}
