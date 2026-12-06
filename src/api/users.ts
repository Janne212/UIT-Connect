import type { Company, Lecturer, Role, Session, Student } from '@/types'
import { getInitials } from '@/components/ui/avatar/avatar'
import { delay, read, write } from './mock/db'

/** Thông tin hiển thị gọn của một người dùng (header, popup tài khoản, danh sách) */
export interface UserSummary {
  id: string
  role: Role
  name: string
  initials: string
  subtitle: string
  profileHref?: string
}

export function summarizeStudent(s: Student): UserSummary {
  return {
    id: s.id,
    role: 'student',
    name: s.name,
    initials: getInitials(s.name),
    subtitle: `${s.faculty} · Khóa ${s.cohort}`,
    profileHref: `/profiles/student/${s.id}`,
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
  }
}

export function summarizeLecturer(l: Lecturer): UserSummary {
  return { id: l.id, role: 'lecturer', name: l.name, initials: l.initials, subtitle: l.faculty }
}

/** Đồng bộ (không await) - dùng trong header để không nhấp nháy */
export function getUserSummarySync(session: Session | null): UserSummary | null {
  if (!session) return null
  const db = read()
  if (session.role === 'student') {
    const s = db.students.find((x) => x.id === session.userId)
    return s ? summarizeStudent(s) : null
  }
  if (session.role === 'company') {
    const c = db.companies.find((x) => x.id === session.userId)
    return c ? summarizeCompany(c) : null
  }
  const l = db.lecturers.find((x) => x.id === session.userId)
  return l ? summarizeLecturer(l) : null
}

export async function getStudent(id: string) {
  return delay(read().students.find((s) => s.id === id) ?? null)
}

export async function getCompany(id: string) {
  return delay(read().companies.find((c) => c.id === id) ?? null)
}

export function getStudentSync(id: string) {
  return read().students.find((s) => s.id === id) ?? null
}

export function getCompanySync(id: string) {
  return read().companies.find((c) => c.id === id) ?? null
}

export function getLecturerSync(id: string) {
  return read().lecturers.find((l) => l.id === id) ?? null
}

export async function listCompanies() {
  return delay(read().companies)
}

export async function updateStudent(id: string, patch: Partial<Student>) {
  write((db) => {
    const s = db.students.find((x) => x.id === id)
    if (s) Object.assign(s, patch)
    const acc = db.accounts.find((a) => a.id === id)
    if (acc && patch.email) acc.email = patch.email
  })
  return delay(getStudentSync(id))
}

export async function updateCompany(id: string, patch: Partial<Company>) {
  write((db) => {
    const c = db.companies.find((x) => x.id === id)
    if (c) Object.assign(c, patch)
  })
  return delay(getCompanySync(id))
}

/** Tìm sinh viên theo tên / email / MSSV (popup mời thành viên) */
export async function searchStudents(query: string, excludeIds: string[] = []) {
  const q = query.trim().toLowerCase()
  if (!q) return delay([] as Student[])
  return delay(
    read()
      .students.filter((s) => !excludeIds.includes(s.id))
      .filter((s) => s.name.toLowerCase().includes(q) || s.email.toLowerCase().includes(q))
      .slice(0, 5),
  )
}
