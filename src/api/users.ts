import type { Company, Lecturer, Role, Session, Student } from '@/types'
import { getInitials } from '@/components/ui/avatar/avatar'
import { delay, prime, read, write } from './mock/db'
import { BACKEND } from './backend/config'
import { act, call, ensure } from './backend/client'
import { updateCompanyAction, updateStudentAction } from '@/server/bridge/actions'

/** Thông tin hiển thị gọn của một người dùng (header, popup tài khoản, danh sách) */
export interface UserSummary {
  id: string
  role: Role
  name: string
  initials: string
  subtitle: string
  profileHref?: string
  /** U-46: ảnh đại diện (SV) / logo (DN) đã tải lên; header dùng cùng ảnh với trang hồ sơ */
  avatarUrl?: string
}

export function summarizeStudent(s: Student): UserSummary {
  return {
    id: s.id,
    role: 'student',
    name: s.name,
    initials: getInitials(s.name),
    subtitle: `${s.faculty} · Khóa ${s.cohort}`,
    profileHref: `/profiles/student/${s.id}`,
    avatarUrl: s.avatarUrl,
  }
}

export function summarizeCompany(c: Company): UserSummary {
  return {
    id: c.id,
    role: 'company',
    name: c.name,
    initials: c.shortName,
    subtitle: c.tagline,
    profileHref: `/profiles/company/${c.id}`,
    avatarUrl: c.logoUrl,
  }
}

export function summarizeLecturer(l: Lecturer, role: Role = 'lecturer'): UserSummary {
  return { id: l.id, role, name: l.name, initials: l.initials, subtitle: role === 'admin' ? 'Quản trị viên' : l.faculty }
}

/** Đồng bộ (không await) - dùng trong header để không nhấp nháy */
export function getUserSummarySync(session: Session | null): UserSummary | null {
  if (!session) return null
  const db = read()
  if (BACKEND) ensure(session.role === 'student' ? 'students' : session.role === 'company' ? 'companies' : 'lecturers', session.userId)
  if (session.role === 'student') {
    const s = db.students.find((x) => x.id === session.userId)
    return s ? summarizeStudent(s) : null
  }
  if (session.role === 'company') {
    const c = db.companies.find((x) => x.id === session.userId)
    return c ? summarizeCompany(c) : null
  }
  // Giảng viên và admin (L-13) cùng nằm trong danh sách lecturers (lớp nối nạp hồ sơ admin vào đây)
  const l = db.lecturers.find((x) => x.id === session.userId)
  if (l) return summarizeLecturer(l, session.role)
  // Dữ liệu mẫu: quản trị viên không có hồ sơ giảng viên
  return session.role === 'admin'
    ? { id: session.userId, role: 'admin', name: 'Quản trị viên', initials: 'QT', subtitle: 'Quản trị viên' }
    : null
}

export async function getStudent(id: string) {
  if (BACKEND) {
    const s = await call('getStudent', id)
    if (s) prime({ students: [s] })
    return s
  }
  return delay(read().students.find((s) => s.id === id) ?? null)
}

export async function getCompany(id: string) {
  if (BACKEND) {
    const c = await call('getCompany', id)
    if (c) prime({ companies: [c] })
    return c
  }
  return delay(read().companies.find((c) => c.id === id) ?? null)
}

export function getStudentSync(id: string) {
  const s = read().students.find((s) => s.id === id) ?? null
  if (BACKEND && !s) ensure('students', id)
  return s
}

export function getCompanySync(id: string) {
  const c = read().companies.find((c) => c.id === id) ?? null
  if (BACKEND && !c) ensure('companies', id)
  return c
}

export function getLecturerSync(id: string) {
  const l = read().lecturers.find((l) => l.id === id) ?? null
  if (BACKEND && !l) ensure('lecturers', id)
  return l
}

export async function listCompanies() {
  if (BACKEND) {
    const list = await call('listCompanies')
    prime({ companies: list })
    return list
  }
  return delay(read().companies)
}

export async function updateStudent(id: string, patch: Partial<Student>) {
  if (BACKEND) {
    await act(updateStudentAction(patch))
    return getStudent(id)
  }
  write((db) => {
    const s = db.students.find((x) => x.id === id)
    if (s) Object.assign(s, patch)
    const acc = db.accounts.find((a) => a.id === id)
    if (acc && patch.email) acc.email = patch.email
  })
  return delay(getStudentSync(id))
}

export async function updateCompany(id: string, patch: Partial<Company>) {
  if (BACKEND) {
    await act(updateCompanyAction(patch))
    return getCompany(id)
  }
  write((db) => {
    const c = db.companies.find((x) => x.id === id)
    if (c) Object.assign(c, patch)
  })
  return delay(getCompanySync(id))
}

/** Tìm sinh viên theo tên / email / MSSV (popup mời thành viên) */
export async function searchStudents(query: string, excludeIds: string[] = []) {
  if (BACKEND) {
    const list = await call('searchStudents', query, excludeIds)
    prime({ students: list })
    return list
  }
  const q = query.trim().toLowerCase()
  if (!q) return delay([] as Student[])
  return delay(
    read()
      .students.filter((s) => !excludeIds.includes(s.id))
      .filter((s) => s.name.toLowerCase().includes(q) || s.email.toLowerCase().includes(q))
      .slice(0, 5),
  )
}
