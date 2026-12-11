import type { Product, ProductKind, Session } from '@/types'
import { hasAnyTag, matches } from '@/lib/format'
import { delay, evict, newId, prime, read, todayISO, write } from './mock/db'
import { BACKEND } from './backend/config'
import { act, call, refresh, remember } from './backend/client'
import { attachToPost } from './backend/upload'
import { storeMockFiles } from './mock/files'
import { readSessionCookie } from '@/lib/session'
import { facultyCodeOf } from '@/constants/options'
import { isParticipant } from './connections'
import { can } from '@/constants/roles'
import {
  createProductAction,
  deletePostAction,
  recordViewAction,
  resubmitPostAction,
  setPostHiddenAction,
  updateProductAction,
} from '@/server/bridge/actions'

export interface ProductFilters {
  query?: string
  field?: string
  skill?: string
  kind?: ProductKind | ''
  sort?: 'newest' | 'oldest' | 'views'
  fields?: string[]
  /** U-19: nhiều kỹ năng / công nghệ (sản phẩm có ít nhất một trong danh sách) */
  skills?: string[]
}

/** Một trang kết quả tìm sản phẩm công khai (phân trang ở server) */
export async function searchProducts(
  filters: ProductFilters,
  page: number,
  pageSize: number,
): Promise<{ items: Product[]; total: number }> {
  if (BACKEND) {
    const res = await call('searchProducts', filters, page, pageSize)
    remember({ groups: res.groups, students: res.students })
    return { items: res.items, total: res.total }
  }
  const all = await listProducts(filters)
  return { items: all.slice((page - 1) * pageSize, page * pageSize), total: all.length }
}

/** Danh sách sản phẩm CÔNG KHAI (đã duyệt). Chế độ BACKEND: tối đa 60 bài đầu (trang danh sách dùng searchProducts) */
export async function listProducts(filters: ProductFilters = {}): Promise<Product[]> {
  if (BACKEND) return (await searchProducts(filters, 1, 60)).items
  const db = read()
  const { query = '', field, skill, kind, sort = 'newest', fields = [], skills = [] } = filters
  let items = db.products.filter((p) => p.status === 'approved')
  items = items.filter((p) => {
    // U-07: tìm cả theo tên nhóm và tên sinh viên đứng tên (sản phẩm cá nhân: chính người đăng, U-03)
    const group = p.groupId ? db.groups.find((g) => g.id === p.groupId)?.name : undefined
    const authors = p.authorIds.map((id) => db.students.find((s) => s.id === id)?.name)
    return matches(query, p.title, p.summary, group, ...authors, ...p.tech)
  })
  // U-84: so nhãn theo slug như chế độ Supabase (không phân biệt hoa thường, dấu, khoảng trắng)
  if (field) items = items.filter((p) => hasAnyTag([p.field], [field]))
  if (fields.length) items = items.filter((p) => hasAnyTag([p.field], fields))
  if (skill) items = items.filter((p) => hasAnyTag(p.tech, [skill]))
  if (skills.length) items = items.filter((p) => hasAnyTag(p.tech, skills))
  if (kind) items = items.filter((p) => p.kind === kind)
  items = [...items].sort((a, b) =>
    sort === 'views'
      ? b.views - a.views
      : sort === 'oldest'
        ? a.postedAt.localeCompare(b.postedAt)
        : b.postedAt.localeCompare(a.postedAt),
  )
  return delay(items)
}

export async function getProduct(id: string) {
  if (BACKEND) {
    const res = await call('getProduct', id)
    if (!res) return null
    remember({ groups: res.groups, students: res.students })
    prime({ products: [res.product] })
    return res.product
  }
  return delay(read().products.find((p) => p.id === id) ?? null)
}

/**
 * U-38: ai xem được trang chi tiết sản phẩm, giống policy post_read của database: bài công khai, giảng viên,
 * tác giả và mọi thành viên của nhóm sở hữu (trước chỉ tác giả: thành viên khác bấm từ trang nhóm bị báo
 * "Không tìm thấy"), các bên của một kết nối tới sản phẩm. Chế độ BACKEND: server đã lọc theo RLS.
 */
export function canViewProduct(p: Product, session: Session | null) {
  if (BACKEND || p.status === 'approved') return true
  if (!session) return false
  if (can(session.role, 'reviewPosts')) return true // L-13: GV và quản trị viên
  if (session.role === 'student') {
    if (p.authorIds.includes(session.userId)) return true
    const group = p.groupId ? read().groups.find((g) => g.id === p.groupId) : undefined
    if (group?.members.some((m) => m.studentId === session.userId)) return true
  }
  return read().connections.some((c) => c.productId === p.id && isParticipant(c, session))
}

export async function listProductsByGroup(groupId: string, publicOnly = true) {
  if (BACKEND) {
    const items = await call('listProductsByGroup', groupId, publicOnly)
    prime({ products: items })
    return items
  }
  return delay(
    read()
      .products.filter((p) => p.groupId === groupId && (!publicOnly || p.status === 'approved'))
      .sort((a, b) => b.postedAt.localeCompare(a.postedAt)),
  )
}

/** Sản phẩm sinh viên đứng tên */
export async function listProductsByStudent(studentId: string, publicOnly = true) {
  if (BACKEND) return call('listProductsByStudent', studentId, publicOnly)
  return delay(
    read()
      .products.filter((p) => p.authorIds.includes(studentId) && (!publicOnly || p.status === 'approved'))
      .sort((a, b) => b.postedAt.localeCompare(a.postedAt)),
  )
}

export async function listSimilarProducts(product: Product, limit = 3) {
  if (BACKEND) return call('listSimilarProducts', product.id, product.field, limit)
  const items = read().products.filter((p) => p.id !== product.id && p.status === 'approved')
  const same = items.filter((p) => p.field === product.field)
  return delay([...same, ...items.filter((p) => p.field !== product.field)].slice(0, limit))
}

export type ProductInput = Pick<
  Product,
  | 'kind'
  | 'title'
  | 'summary'
  | 'description'
  | 'field'
  | 'tech'
  | 'groupId'
  | 'authorIds'
  | 'advisor'
  | 'attachments'
> & { highlightsText: string; link: string }

function toBridge(input: ProductInput) {
  return {
    kind: input.kind,
    title: input.title,
    summary: input.summary,
    description: input.description,
    field: input.field,
    tech: input.tech,
    groupId: input.groupId,
    advisor: input.advisor,
    highlightsText: input.highlightsText,
    link: input.link,
  }
}

function fromInput(input: ProductInput) {
  return {
    kind: input.kind,
    title: input.title.trim(),
    summary: input.summary.trim(),
    description: input.description,
    field: input.field,
    tech: input.tech,
    groupId: input.groupId,
    authorIds: input.authorIds,
    advisor: input.advisor?.trim() || undefined,
    attachments: input.attachments,
    highlights: input.highlightsText
      .split('\n')
      .map((l) => l.trim())
      .filter(Boolean),
    githubUrl: input.link.trim() || undefined,
  }
}

/** Luồng 9: Thêm project/product/paper (kèm thành viên nhóm) -> Chờ duyệt */
export async function createProduct(input: ProductInput) {
  if (BACKEND) {
    const newId = await act(createProductAction(toBridge(input)), { refresh: false })
    try {
      await attachToPost(newId, input.attachments, true)
    } finally {
      await refresh()
    }
    return newId
  }
  const id = newId('pr')
  // U-22: lưu nội dung tệp đính kèm vào IndexedDB, bài chỉ giữ id + tên tệp
  const attachments = await storeMockFiles(input.attachments)
  write((db) => {
    // nhãn khoa của sản phẩm theo khoa của người đăng (trước luôn là "CS")
    const poster = db.students.find((s) => s.id === readSessionCookie()?.userId)
    db.products.unshift({
      id,
      faculty: facultyCodeOf(poster?.faculty) ?? 'CS',
      metrics: [],
      collaboration: 'Hợp tác phát triển',
      timeline: '',
      teamSize: `${input.authorIds.length} sinh viên`,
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

/** Luồng 12, 13, 15: sửa xong quay về Chờ duyệt */
export async function updateProduct(id: string, input: ProductInput, resubmit = false) {
  if (BACKEND) {
    await act(updateProductAction(id, toBridge(input), resubmit), { refresh: false })
    try {
      await attachToPost(id, input.attachments, false)
    } finally {
      await refresh()
    }
    return id
  }
  const attachments = await storeMockFiles(input.attachments)
  write((db) => {
    const p = db.products.find((x) => x.id === id)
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

/** Luồng 11 & 14 */
export async function deleteProduct(id: string) {
  if (BACKEND) {
    await act(deletePostAction(id))
    evict('products', id)
    return true
  }
  write((db) => {
    db.products = db.products.filter((p) => p.id !== id)
  })
  return delay(true)
}

export async function setProductHidden(id: string, hidden: boolean) {
  if (BACKEND) return act(setPostHiddenAction(id, hidden))
  write((db) => {
    const p = db.products.find((x) => x.id === id)
    if (p && (p.status === 'approved' || p.status === 'hidden')) p.status = hidden ? 'hidden' : 'approved'
  })
  return delay(true)
}

export async function resubmitProduct(id: string) {
  if (BACKEND) return act(resubmitPostAction(id))
  write((db) => {
    const p = db.products.find((x) => x.id === id)
    if (!p || p.status !== 'rejected') return
    p.status = 'pending'
    p.review = { submitCount: p.review.submitCount + 1, submittedAt: todayISO() }
  })
  return delay(true)
}

export async function incrementProductViews(id: string) {
  if (BACKEND) {
    await recordViewAction(id).catch(() => undefined)
    return
  }
  write((db) => {
    const p = db.products.find((x) => x.id === id)
    if (p) p.views += 1
  })
}
