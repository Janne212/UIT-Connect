import type { Product, ProductKind } from '@/types'
import { matches } from '@/lib/format'
import { delay, newId, read, todayISO, write } from './mock/db'

export interface ProductFilters {
  query?: string
  field?: string
  skill?: string
  kind?: ProductKind | ''
  sort?: 'newest' | 'oldest' | 'views'
  fields?: string[]
}

/** Danh sách sản phẩm CÔNG KHAI (đã duyệt) */
export async function listProducts(filters: ProductFilters = {}) {
  const db = read()
  const { query = '', field, skill, kind, sort = 'newest', fields = [] } = filters
  let items = db.products.filter((p) => p.status === 'approved')
  items = items.filter((p) => {
    const group = db.groups.find((g) => g.id === p.groupId)
    return matches(query, p.title, p.summary, group?.name, ...p.tech)
  })
  if (field) items = items.filter((p) => p.field === field)
  if (fields.length) items = items.filter((p) => fields.includes(p.field))
  if (skill) items = items.filter((p) => p.tech.includes(skill))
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
  return delay(read().products.find((p) => p.id === id) ?? null)
}

export async function listProductsByGroup(groupId: string, publicOnly = true) {
  return delay(
    read()
      .products.filter((p) => p.groupId === groupId && (!publicOnly || p.status === 'approved'))
      .sort((a, b) => b.postedAt.localeCompare(a.postedAt)),
  )
}

/** Sản phẩm sinh viên đứng tên */
export async function listProductsByStudent(studentId: string, publicOnly = true) {
  return delay(
    read()
      .products.filter((p) => p.authorIds.includes(studentId) && (!publicOnly || p.status === 'approved'))
      .sort((a, b) => b.postedAt.localeCompare(a.postedAt)),
  )
}

export async function listSimilarProducts(product: Product, limit = 3) {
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
  const id = newId('pr')
  write((db) => {
    db.products.unshift({
      id,
      faculty: 'CS',
      metrics: [],
      collaboration: 'Hợp tác phát triển',
      timeline: '',
      teamSize: `${input.authorIds.length} sinh viên`,
      views: 0,
      postedAt: todayISO(),
      status: 'pending',
      review: { submitCount: 1, submittedAt: todayISO() },
      ...fromInput(input),
    })
  })
  return delay(id, 300)
}

/** Luồng 12, 13, 15: sửa xong quay về Chờ duyệt */
export async function updateProduct(id: string, input: ProductInput) {
  write((db) => {
    const p = db.products.find((x) => x.id === id)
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

/** Luồng 11 & 14 */
export async function deleteProduct(id: string) {
  write((db) => {
    db.products = db.products.filter((p) => p.id !== id)
  })
  return delay(true)
}

export async function setProductHidden(id: string, hidden: boolean) {
  write((db) => {
    const p = db.products.find((x) => x.id === id)
    if (p && (p.status === 'approved' || p.status === 'hidden')) p.status = hidden ? 'hidden' : 'approved'
  })
  return delay(true)
}

export async function resubmitProduct(id: string) {
  write((db) => {
    const p = db.products.find((x) => x.id === id)
    if (!p || p.status !== 'rejected') return
    p.status = 'pending'
    p.review = { submitCount: p.review.submitCount + 1, submittedAt: todayISO() }
  })
  return delay(true)
}

export async function incrementProductViews(id: string) {
  write((db) => {
    const p = db.products.find((x) => x.id === id)
    if (p) p.views += 1
  })
}
