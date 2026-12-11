import type { Problem, Session } from '@/types'
import { daysLeft, hasAnyTag, matches } from '@/lib/format'
import { delay, newId, read, todayISO, write } from './mock/db'
import { pushNotification } from './notifications'
import { BACKEND } from './backend/config'
import { act, call, refresh, remember } from './backend/client'
import { attachToPost } from './backend/upload'
import { storeMockFiles } from './mock/files'
import { evict, prime } from './mock/db'
import { isParticipant } from './connections'
import { can } from '@/constants/roles'
import {
  createProblemAction,
  deletePostAction,
  recordViewAction,
  resubmitPostAction,
  setPostHiddenAction,
  updateProblemAction,
} from '@/server/bridge/actions'

/** Trạng thái hiển thị trên card: còn mở / đã có kết nối / hết hạn */
export type ProblemState = 'open' | 'connected' | 'expired'

export function getProblemState(p: Problem): ProblemState {
  if (BACKEND && p.solveStatus) return p.solveStatus !== 'open' ? 'connected' : daysLeft(p.deadline) < 0 ? 'expired' : 'open'
  if (daysLeft(p.deadline) < 0) return 'expired'
  const connected = read().connections.some(
    (c) => c.problemId === p.id && (c.status === 'in_progress' || c.status === 'completed'),
  )
  return connected ? 'connected' : 'open'
}

/**
 * U-55: bài toán đã giải quyết (có kết nối hoàn thành). Chế độ Supabase theo BusinessProblem.solve_status (ai cũng đọc
 * được); dữ liệu mẫu theo kết nối hoàn thành.
 */
export function isProblemSolved(p: Problem): boolean {
  if (BACKEND && p.solveStatus) return p.solveStatus === 'solved'
  return read().connections.some((c) => c.problemId === p.id && c.status === 'completed')
}

export interface ProblemFilters {
  query?: string
  field?: string
  skill?: string
  state?: ProblemState | ''
  sort?: 'newest' | 'oldest' | 'views'
  /** Lọc nhanh theo nhiều lĩnh vực (chip "Đang lọc") */
  fields?: string[]
  /** U-19: nhiều kỹ năng (bài có ít nhất một kỹ năng trong danh sách) */
  skills?: string[]
}

/** Một trang kết quả tìm bài toán công khai (phân trang ở server: dữ liệu thật có thể hàng chục nghìn bài) */
export async function searchProblems(
  filters: ProblemFilters,
  page: number,
  pageSize: number,
): Promise<{ items: Problem[]; total: number }> {
  if (BACKEND) {
    const res = await call('searchProblems', filters, page, pageSize)
    remember({ companies: res.companies })
    return { items: res.items, total: res.total }
  }
  const all = await listProblems(filters)
  return { items: all.slice((page - 1) * pageSize, page * pageSize), total: all.length }
}

/** Danh sách bài toán CÔNG KHAI (đã duyệt). Chế độ BACKEND: tối đa 60 bài đầu (trang danh sách dùng searchProblems) */
export async function listProblems(filters: ProblemFilters = {}): Promise<Problem[]> {
  if (BACKEND) return (await searchProblems(filters, 1, 60)).items
  const db = read()
  let items = db.problems.filter((p) => p.status === 'approved')
  const { query = '', field, skill, state, sort = 'newest', fields = [], skills = [] } = filters
  items = items.filter((p) => {
    // U-07: tìm cả theo tên doanh nghiệp
    const company = db.companies.find((c) => c.id === p.companyId)
    return matches(query, p.title, p.summary, company?.name, ...p.tags)
  })
  // U-84: so nhãn theo slug như chế độ Supabase (không phân biệt hoa thường, dấu, khoảng trắng)
  if (field) items = items.filter((p) => hasAnyTag([p.field], [field]))
  if (fields.length) items = items.filter((p) => hasAnyTag([p.field], fields))
  if (skill) items = items.filter((p) => hasAnyTag([...p.skills, ...p.tags], [skill]))
  if (skills.length) items = items.filter((p) => hasAnyTag([...p.skills, ...p.tags], skills))
  if (state) items = items.filter((p) => getProblemState(p) === state)
  items = [...items].sort((a, b) =>
    sort === 'views'
      ? b.views - a.views
      : sort === 'oldest'
        ? a.postedAt.localeCompare(b.postedAt)
        : b.postedAt.localeCompare(a.postedAt),
  )
  return delay(items)
}

export async function getProblem(id: string) {
  if (BACKEND) {
    const res = await call('getProblem', id)
    if (!res) return null
    remember({ companies: res.companies })
    prime({ problems: [res.problem] })
    return res.problem
  }
  return delay(read().problems.find((p) => p.id === id) ?? null)
}

/**
 * U-38: ai xem được trang chi tiết bài toán, giống policy post_read của database: bài công khai, doanh nghiệp đăng bài,
 * giảng viên, các bên của một kết nối tới bài (bài đã ẩn / chưa duyệt vẫn mở được từ trang Kết nối, thông báo).
 * Chế độ BACKEND: server đã lọc theo RLS, đọc được là xem được.
 */
export function canViewProblem(p: Problem, session: Session | null) {
  if (BACKEND || p.status === 'approved') return true
  if (!session) return false
  if (can(session.role, 'reviewPosts')) return true // L-13: GV và quản trị viên
  if (session.role === 'company' && session.userId === p.companyId) return true
  return read().connections.some((c) => c.problemId === p.id && isParticipant(c, session))
}

/** Bài toán của một doanh nghiệp. publicOnly = chỉ bài đã duyệt (xem hồ sơ người khác) */
export async function listProblemsByCompany(companyId: string, publicOnly = true) {
  if (BACKEND) return call('listProblemsByCompany', companyId, publicOnly)
  return delay(
    read()
      .problems.filter((p) => p.companyId === companyId && (!publicOnly || p.status === 'approved'))
      .sort((a, b) => b.postedAt.localeCompare(a.postedAt)),
  )
}

/** Bài toán tương tự (cùng lĩnh vực) */
export async function listSimilarProblems(problem: Problem, limit = 3) {
  if (BACKEND) return call('listSimilarProblems', problem.id, problem.field, limit)
  const items = read().problems.filter((p) => p.id !== problem.id && p.status === 'approved')
  const same = items.filter((p) => p.field === problem.field)
  return delay([...same, ...items.filter((p) => p.field !== problem.field)].slice(0, limit))
}

export type ProblemInput = Pick<
  Problem,
  | 'title'
  | 'summary'
  | 'description'
  | 'field'
  | 'skills'
  | 'collaboration'
  | 'deadline'
  | 'teamSize'
  | 'attachments'
> & { benefitsText: string; expectedText: string }

function toBridge(input: ProblemInput) {
  return {
    title: input.title,
    summary: input.summary,
    description: input.description,
    field: input.field,
    skills: input.skills,
    collaboration: input.collaboration,
    deadline: input.deadline,
    teamSize: input.teamSize,
    benefitsText: input.benefitsText,
    expectedText: input.expectedText,
  }
}

function toLines(text: string) {
  return text
    .split('\n')
    .map((l) => l.replace(/^[•\-\s]+/, '').trim())
    .filter(Boolean)
}

function fromInput(input: ProblemInput) {
  return {
    title: input.title.trim(),
    summary: input.summary.trim(),
    description: input.description,
    field: input.field,
    skills: input.skills,
    tags: [...input.skills],
    collaboration: input.collaboration,
    deadline: input.deadline,
    teamSize: input.teamSize,
    attachments: input.attachments,
    benefits: toLines(input.benefitsText).map((line) => {
      const [title, ...rest] = line.split(':')
      return { title: title.trim(), description: rest.join(':').trim() }
    }),
    expectedResults: toLines(input.expectedText),
  }
}

/** Luồng 10: Thêm bài toán -> trạng thái Chờ duyệt */
export async function createProblem(companyId: string, input: ProblemInput) {
  if (BACKEND) {
    const newId = await act(createProblemAction(toBridge(input)), { refresh: false })
    try {
      await attachToPost(newId, input.attachments, true)
    } finally {
      await refresh()
    }
    return newId
  }
  const id = newId('p')
  // U-22: lưu nội dung tệp đính kèm vào IndexedDB, bài chỉ giữ id + tên tệp
  const attachments = await storeMockFiles(input.attachments)
  write((db) => {
    db.problems.unshift({
      id,
      companyId,
      requirements: [],
      views: 0,
      postedAt: todayISO(),
      status: 'pending',
      review: { submitCount: 1, submittedAt: todayISO() },
      ...fromInput(input),
      attachments,
    })
  })
  return delay(id, 300)
}

/**
 * Luồng 12 & 15: Chỉnh sửa bài.
 * - Bài đang chờ duyệt: sửa xong vẫn chờ duyệt.
 * - Bài đã duyệt / bị từ chối / đã ẩn: sửa xong quay lại Chờ duyệt (Luồng 13: publish lại).
 */
export async function updateProblem(id: string, input: ProblemInput, resubmit = false) {
  if (BACKEND) {
    await act(updateProblemAction(id, toBridge(input), resubmit), { refresh: false })
    try {
      await attachToPost(id, input.attachments, false)
    } finally {
      await refresh()
    }
    return id
  }
  const attachments = await storeMockFiles(input.attachments)
  write((db) => {
    const p = db.problems.find((x) => x.id === id)
    if (!p) return
    const wasPending = p.status === 'pending'
    Object.assign(p, fromInput(input), { attachments })
    p.status = 'pending'
    p.review = {
      submitCount: wasPending ? p.review.submitCount : p.review.submitCount + 1,
      submittedAt: todayISO(),
    }
  })
  return delay(id, 300)
}

/** Luồng 11 & 14: Xóa yêu cầu publish / Xóa bài đã publish */
export async function deleteProblem(id: string) {
  if (BACKEND) {
    await act(deletePostAction(id))
    evict('problems', id)
    return true
  }
  write((db) => {
    db.problems = db.problems.filter((p) => p.id !== id)
  })
  return delay(true)
}

/** Ẩn bài đã duyệt / Hiện lại bài đã ẩn (Luồng 13: hiển thị lại không cần duyệt lại) */
export async function setProblemHidden(id: string, hidden: boolean) {
  if (BACKEND) return act(setPostHiddenAction(id, hidden))
  write((db) => {
    const p = db.problems.find((x) => x.id === id)
    if (p && (p.status === 'approved' || p.status === 'hidden')) p.status = hidden ? 'hidden' : 'approved'
  })
  return delay(true)
}

export async function incrementProblemViews(id: string) {
  if (BACKEND) {
    await recordViewAction(id).catch(() => undefined)
    return
  }
  write((db) => {
    const p = db.problems.find((x) => x.id === id)
    if (p) p.views += 1
  })
}

/** Gửi lại bài bị từ chối mà không sửa nội dung */
export async function resubmitProblem(id: string) {
  if (BACKEND) return act(resubmitPostAction(id))
  write((db) => {
    const p = db.problems.find((x) => x.id === id)
    if (!p || p.status !== 'rejected') return
    p.status = 'pending'
    p.review = { submitCount: p.review.submitCount + 1, submittedAt: todayISO() }
    db.lecturers.forEach((l) =>
      pushNotification(db, {
        userId: l.id,
        category: 'review',
        badge: 'CD',
        tone: 'warning',
        title: 'Bài đăng gửi duyệt lại',
        body: `“${p.title}” vừa được gửi duyệt lại.`,
        href: '/review',
      }),
    )
  })
  return delay(true)
}
