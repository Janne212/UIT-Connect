import type { Problem } from '@/types'
import { daysLeft, matches } from '@/lib/format'
import { delay, newId, read, todayISO, write } from './mock/db'
import { pushNotification } from './notifications'

/** Trạng thái hiển thị trên card: còn mở / đã có kết nối / hết hạn */
export type ProblemState = 'open' | 'connected' | 'expired'

export function getProblemState(p: Problem): ProblemState {
  if (daysLeft(p.deadline) < 0) return 'expired'
  const connected = read().connections.some(
    (c) => c.problemId === p.id && (c.status === 'in_progress' || c.status === 'completed'),
  )
  return connected ? 'connected' : 'open'
}

export interface ProblemFilters {
  query?: string
  field?: string
  skill?: string
  state?: ProblemState | ''
  sort?: 'newest' | 'oldest' | 'views'
  /** Lọc nhanh theo nhiều lĩnh vực (chip "Đang lọc") */
  fields?: string[]
}

/** Danh sách bài toán CÔNG KHAI (đã duyệt) */
export async function listProblems(filters: ProblemFilters = {}) {
  const db = read()
  let items = db.problems.filter((p) => p.status === 'approved')
  const { query = '', field, skill, state, sort = 'newest', fields = [] } = filters
  items = items.filter((p) => {
    const company = db.companies.find((c) => c.id === p.companyId)
    return matches(query, p.title, p.summary, company?.name, ...p.tags)
  })
  if (field) items = items.filter((p) => p.field === field)
  if (fields.length) items = items.filter((p) => fields.includes(p.field))
  if (skill) items = items.filter((p) => p.skills.includes(skill) || p.tags.includes(skill))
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
  return delay(read().problems.find((p) => p.id === id) ?? null)
}

/** Bài toán của một doanh nghiệp. publicOnly = chỉ bài đã duyệt (xem hồ sơ người khác) */
export async function listProblemsByCompany(companyId: string, publicOnly = true) {
  return delay(
    read()
      .problems.filter((p) => p.companyId === companyId && (!publicOnly || p.status === 'approved'))
      .sort((a, b) => b.postedAt.localeCompare(a.postedAt)),
  )
}

/** Bài toán tương tự (cùng lĩnh vực) */
export async function listSimilarProblems(problem: Problem, limit = 3) {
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
  const id = newId('p')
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
    })
  })
  return delay(id, 300)
}

/**
 * Luồng 12 & 15: Chỉnh sửa bài.
 * - Bài đang chờ duyệt: sửa xong vẫn chờ duyệt.
 * - Bài đã duyệt / bị từ chối / đã ẩn: sửa xong quay lại Chờ duyệt (Luồng 13: publish lại).
 */
export async function updateProblem(id: string, input: ProblemInput) {
  write((db) => {
    const p = db.problems.find((x) => x.id === id)
    if (!p) return
    const wasPending = p.status === 'pending'
    Object.assign(p, fromInput(input))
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
  write((db) => {
    db.problems = db.problems.filter((p) => p.id !== id)
  })
  return delay(true)
}

/** Ẩn bài đã duyệt / Hiện lại bài đã ẩn (Luồng 13: hiển thị lại không cần duyệt lại) */
export async function setProblemHidden(id: string, hidden: boolean) {
  write((db) => {
    const p = db.problems.find((x) => x.id === id)
    if (p && (p.status === 'approved' || p.status === 'hidden')) p.status = hidden ? 'hidden' : 'approved'
  })
  return delay(true)
}

export async function incrementProblemViews(id: string) {
  write((db) => {
    const p = db.problems.find((x) => x.id === id)
    if (p) p.views += 1
  })
}

/** Gửi lại bài bị từ chối mà không sửa nội dung */
export async function resubmitProblem(id: string) {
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
