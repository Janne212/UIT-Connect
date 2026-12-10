import type { AdminAccount, AdminAccountFilter, AdminAccountPatch, Session } from '@/types'
import { delay, read, write } from './mock/db'
import { ApiError } from './errors'
import { BACKEND } from './backend/config'
import { act, call } from './backend/client'
import { adminUpdateAccountAction } from '@/server/bridge/actions'
import { matches } from '@/lib/format'
import { getInitials } from '@/components/ui/avatar/avatar'

/**
 * L-13: quản trị tài khoản (chỉ admin). Chế độ BACKEND: RPC admin_list_accounts / admin_update_account (database kiểm
 * tra quyền và luật). Chế độ dữ liệu mẫu: làm lại cùng các luật trên dữ liệu giả.
 */

const PAGE_SIZE = 20

function mockAccounts(): AdminAccount[] {
  const db = read()
  return db.accounts.map((a) => {
    const s = db.students.find((x) => x.id === a.id)
    const c = db.companies.find((x) => x.id === a.id)
    const l = db.lecturers.find((x) => x.id === a.id)
    return {
      id: a.id,
      email: a.email,
      name: s?.name ?? c?.representative.name ?? l?.name ?? (a.role === 'admin' ? 'Quản trị viên' : a.email),
      role: a.role,
      active: a.active !== false,
      pending: false,
      studentCode: a.studentCode ?? '',
      detail: s ? [s.major, s.faculty].filter(Boolean).join(' · ') : c ? c.name : l?.faculty ?? '',
      createdAt: a.createdAt ?? '2026-01-01T00:00:00.000Z',
      lastSignInAt: null,
    }
  })
}

/** Danh sách tài khoản: tìm theo tên / email / MSSV / tên doanh nghiệp, lọc vai trò và trạng thái, 20 dòng / trang */
export async function listAccounts(filter: AdminAccountFilter) {
  if (BACKEND) return call('adminListAccounts', filter)
  const all = mockAccounts()
    .filter((a) => !filter.role || a.role === filter.role)
    .filter((a) =>
      !filter.status
        ? true
        : filter.status === 'locked'
          ? !a.active
          : filter.status === 'pending'
            ? a.pending
            : a.active && !a.pending,
    )
    .filter((a) => !filter.query.trim() || matches(filter.query, a.name, a.email, a.studentCode, a.detail))
    .sort((x, y) => y.createdAt.localeCompare(x.createdAt))
  const start = (Math.max(1, filter.page) - 1) * PAGE_SIZE
  return delay({ items: all.slice(start, start + PAGE_SIZE), total: all.length, pageSize: PAGE_SIZE })
}

/** Đổi vai trò / khóa, mở khóa / sửa MSSV. `me` = phiên của admin đang thao tác */
export async function updateAccount(me: Session, id: string, patch: AdminAccountPatch) {
  if (BACKEND) {
    await act(adminUpdateAccountAction(id, patch))
    return true
  }
  const db = read()
  const acc = db.accounts.find((a) => a.id === id)
  if (!acc) throw new ApiError('Không tìm thấy tài khoản')
  const role = patch.role ?? acc.role
  const active = patch.active ?? acc.active !== false
  if (id === me.userId && (role !== acc.role || !active)) {
    throw new ApiError('Không thể tự đổi vai trò hoặc tự khóa tài khoản của chính mình')
  }
  if (role !== acc.role) {
    if (role === 'company' || acc.role === 'company') {
      throw new ApiError('Không đổi được vai trò giữa doanh nghiệp và các vai trò khác (tài khoản doanh nghiệp gắn với hồ sơ doanh nghiệp)')
    }
    const inGroup = db.groups.some((g) => g.members.some((m) => m.studentId === id))
    const openConnection = db.connections.some(
      (c) => c.student.studentId === id && !c.student.groupId && (c.status === 'pending' || c.status === 'in_progress'),
    )
    if (acc.role === 'student' && (inGroup || openConnection)) {
      throw new ApiError('Sinh viên còn ở trong nhóm hoặc còn kết nối đang mở: cần rời nhóm và kết thúc kết nối trước khi đổi vai trò')
    }
  }
  let code = patch.studentCode !== undefined ? patch.studentCode.trim() : (acc.studentCode ?? '')
  if (role !== 'student') code = ''
  else if (code && !/^[0-9]{6,12}$/.test(code)) throw new ApiError('MSSV gồm 6–12 chữ số', 'studentCode')
  if (code && db.accounts.some((a) => a.id !== id && a.studentCode === code)) {
    throw new ApiError('MSSV này đã thuộc tài khoản khác', 'studentCode')
  }
  write((d) => {
    const a = d.accounts.find((x) => x.id === id)
    if (!a) return
    a.role = role
    a.active = active
    a.studentCode = code || undefined
    // Sinh viên được nâng lên giảng viên / admin: có thêm hồ sơ dạng giảng viên để header, popup hiện đúng tên
    const s = d.students.find((x) => x.id === id)
    if ((role === 'lecturer' || role === 'admin') && s && !d.lecturers.some((l) => l.id === id)) {
      d.lecturers.push({ id, name: s.name, initials: getInitials(s.name), faculty: s.faculty, email: s.email })
    }
  })
  return delay(true)
}
