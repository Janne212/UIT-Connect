import type { PostStatus, ReviewInfo, Role, Session } from '@/types'
import { PRODUCT_KIND_LABEL } from '@/constants/options'
import { matches } from '@/lib/format'
import { delay, read, todayISO, write } from './mock/db'
import { pushNotification } from './notifications'
import { BACKEND } from './backend/config'
import { act, call, meta } from './backend/client'
import { reviewPostAction } from '@/server/bridge/actions'

/**
 * Bài đăng ở dạng bảng (trang Quản lý bài đăng & Duyệt bài).
 * Gộp chung bài toán (DN) và sản phẩm (SV).
 */
export interface PostRow {
  kind: 'problem' | 'product'
  id: string
  title: string
  status: PostStatus
  /** Phân loại hiển thị: "Bài toán" / "Project" / "Product" / "Paper" */
  category: string
  /** Người / đơn vị đăng */
  author: string
  /** Số đề xuất kết nối nhận được */
  proposals: number
  /** Hạn nhận (bài toán) */
  deadline?: string
  postedAt: string
  review: ReviewInfo
  viewHref: string
  editHref: string
}

function rows(): PostRow[] {
  const db = read()
  const problemRows: PostRow[] = db.problems.map((p) => ({
    kind: 'problem',
    id: p.id,
    title: p.title,
    status: p.status,
    category: 'Bài toán',
    author: db.companies.find((c) => c.id === p.companyId)?.name ?? '',
    proposals: db.connections.filter((c) => c.problemId === p.id).length,
    deadline: p.deadline,
    postedAt: p.postedAt,
    review: p.review,
    viewHref: `/problems/${p.id}`,
    editHref: `/forms/problem?edit=${p.id}`,
  }))
  const productRows: PostRow[] = db.products.map((p) => ({
    kind: 'product',
    id: p.id,
    title: p.title,
    status: p.status,
    category: PRODUCT_KIND_LABEL[p.kind],
    // sản phẩm của nhóm -> tên nhóm; sản phẩm cá nhân (U-03) -> tên sinh viên đăng
    author: p.groupId
      ? (db.groups.find((g) => g.id === p.groupId)?.name ?? '')
      : (db.students.find((s) => s.id === p.authorIds[0])?.name ?? ''),
    proposals: db.connections.filter((c) => c.productId === p.id).length,
    postedAt: p.postedAt,
    review: p.review,
    viewHref: `/products/${p.id}`,
    editHref: `/forms/product?edit=${p.id}`,
  }))
  return [...problemRows, ...productRows]
}

/** Bài đăng của người dùng hiện tại (SV: sản phẩm mình đứng tên, DN: bài toán của mình) */
export function listMyPostsSync(session: Session): PostRow[] {
  if (BACKEND) return meta.myPosts
  const db = read()
  return rows()
    .filter((r) => {
      if (session.role === 'company') {
        return r.kind === 'problem' && db.problems.find((p) => p.id === r.id)?.companyId === session.userId
      }
      if (session.role === 'student') {
        return (
          r.kind === 'product' && db.products.find((p) => p.id === r.id)?.authorIds.includes(session.userId)
        )
      }
      return false
    })
    .sort((a, b) => b.postedAt.localeCompare(a.postedAt))
}

export async function listMyPosts(session: Session) {
  if (BACKEND) {
    meta.myPosts = await call('listMyPosts')
    return meta.myPosts
  }
  return delay(listMyPostsSync(session))
}

/** Hàng đợi duyệt của giảng viên */
export async function listReviewQueue(query = '') {
  if (BACKEND) return call('listReviewQueue', query)
  return delay(
    rows()
      .filter((r) => matches(query, r.title, r.author, r.id))
      .sort((a, b) => {
        // Chờ duyệt lên đầu
        if (a.status === 'pending' && b.status !== 'pending') return -1
        if (b.status === 'pending' && a.status !== 'pending') return 1
        return b.review.submittedAt.localeCompare(a.review.submittedAt)
      }),
  )
}

export function countPendingReviewsSync() {
  if (BACKEND) return meta.pendingReviews
  return rows().filter((r) => r.status === 'pending').length
}

export interface PostStats {
  total: number
  approved: number
  pending: number
  rejected: number
  hidden: number
  /** Đăng trong 30 ngày qua */
  recent: number
  /** Gửi duyệt lại (lần gửi > 1) */
  resubmitted: number
}

export function computeStats(list: PostRow[]): PostStats {
  const monthAgo = new Date(Date.now() - 30 * 86_400_000).toISOString().slice(0, 10)
  return {
    total: list.length,
    approved: list.filter((r) => r.status === 'approved').length,
    pending: list.filter((r) => r.status === 'pending').length,
    rejected: list.filter((r) => r.status === 'rejected').length,
    hidden: list.filter((r) => r.status === 'hidden').length,
    recent: list.filter((r) => r.postedAt >= monthAgo).length,
    resubmitted: list.filter((r) => r.status === 'pending' && r.review.submitCount > 1).length,
  }
}

function ownerIds(kind: PostRow['kind'], id: string): { ids: string[]; role: Role; title: string } | null {
  const db = read()
  if (kind === 'problem') {
    const p = db.problems.find((x) => x.id === id)
    return p ? { ids: [p.companyId], role: 'company', title: p.title } : null
  }
  const p = db.products.find((x) => x.id === id)
  return p ? { ids: p.authorIds, role: 'student', title: p.title } : null
}

/** Bài đã xóa của tôi (B-10: lịch sử xóa, chỉ chủ bài xem) */
export interface DeletedPostRow {
  id: string
  code: string
  title: string
  kind: PostRow['kind']
  deletedAt: string
}
export async function listMyDeletedPosts(): Promise<DeletedPostRow[]> {
  if (BACKEND) return call('listDeletedPosts')
  return delay([])
}

/** Thống kê trang Duyệt bài (T-03: đếm ở server, không phụ thuộc số bài tải về) */
export async function getReviewStats() {
  if (BACKEND) return call('reviewStats')
  const list = await listReviewQueue()
  const weekAgo = new Date(Date.now() - 7 * 86_400_000).toISOString().slice(0, 10)
  return {
    pending: list.filter((r) => r.status === 'pending').length,
    approvedThisWeek: list.filter((r) => r.status === 'approved' && (r.review.reviewedAt ?? '') >= weekAgo).length,
    rejected: list.filter((r) => r.status === 'rejected').length,
    resubmitted: list.filter((r) => r.status === 'pending' && r.review.submitCount > 1).length,
  }
}

/** Luồng 16: Duyệt yêu cầu publish */
export async function approvePost(kind: PostRow['kind'], id: string, reviewerId: string) {
  if (BACKEND) return act(reviewPostAction(id, 'approve'))
  const owner = ownerIds(kind, id)
  write((db) => {
    const item =
      kind === 'problem' ? db.problems.find((x) => x.id === id) : db.products.find((x) => x.id === id)
    if (!item) return
    item.status = 'approved'
    item.review = {
      ...item.review,
      reviewedAt: todayISO(),
      reviewerId,
      rejectReason: undefined,
      rejectNote: undefined,
    }
    owner?.ids.forEach((uid) =>
      pushNotification(db, {
        userId: uid,
        category: 'review',
        badge: 'OK',
        tone: 'success',
        title: 'Bài đăng đã được duyệt',
        body: `“${owner.title}” đã được giảng viên duyệt và hiển thị công khai.`,
        href: kind === 'problem' ? `/problems/${id}` : `/products/${id}`,
      }),
    )
  })
  return delay(true)
}

/** Luồng 16: Từ chối (kèm lý do) */
export async function rejectPost(
  kind: PostRow['kind'],
  id: string,
  reviewerId: string,
  reason: string,
  note: string,
  allowResubmit: boolean,
) {
  if (BACKEND) return act(reviewPostAction(id, 'reject', reason, note, allowResubmit))
  const owner = ownerIds(kind, id)
  write((db) => {
    const item =
      kind === 'problem' ? db.problems.find((x) => x.id === id) : db.products.find((x) => x.id === id)
    if (!item) return
    item.status = 'rejected'
    item.review = {
      ...item.review,
      reviewedAt: todayISO(),
      reviewerId,
      rejectReason: reason,
      rejectNote: note,
      allowResubmit,
    }
    owner?.ids.forEach((uid) =>
      pushNotification(db, {
        userId: uid,
        category: 'review',
        badge: 'TC',
        tone: 'danger',
        title: 'Bài đăng bị từ chối',
        body: `“${owner.title}”: ${reason}.`,
        // U-02: mở trang chi tiết bài (chủ bài xem được cả bài bị từ chối, kèm lý do)
        href: kind === 'problem' ? `/problems/${id}` : `/products/${id}`,
      }),
    )
  })
  return delay(true)
}
