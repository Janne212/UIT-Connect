// Dòng database -> kiểu Problem / Product / PostRow / ReviewInfo của frontend (src/types). Hàm thuần, chạy được ở cả
// server lẫn trình duyệt. Quy ước giống scripts/generate-seed.ts (chiều ngược lại) để dữ liệu demo đi hai chiều khớp nhau.
import type { Attachment, PostStatus, Problem, Product, ProductKind, ReviewInfo } from '@/types'
import { COLLABORATION_TYPE_LABEL, PROJECT_FORM_LABEL } from '@/lib/constants'
import { dateVN } from '@/lib/time'
import type { AttachmentRow, ContentRow, ItemRow, PostBaseRow, ProblemRow, ReviewRow, TagRow } from './rows'

// U-15: cùng nhãn tiếng Việt với PRODUCT_KIND_LABEL của src/constants/options.ts (cột "Phân loại" của bảng quản lý)
const PRODUCT_KIND_LABEL: Record<ProductKind, string> = { project: 'Dự án', product: 'Sản phẩm', paper: 'Bài báo' }

export const paragraphs = (text: string | null | undefined) =>
  (text ?? '').split(/\n{2,}/).map((p) => p.trim()).filter(Boolean)

export function formatSize(bytes: number | null | undefined) {
  const b = bytes ?? 0
  return b > 1024 * 1024 ? `${(b / 1024 / 1024).toFixed(1)} MB` : `${Math.max(1, Math.round(b / 1024))} KB`
}

const byOrder = <T extends { sort_order: number }>(rows: T[] | undefined) => [...(rows ?? [])].sort((a, b) => a.sort_order - b.sort_order)

export function tagNames(tags: TagRow[] | undefined) {
  const sorted = byOrder(tags)
  return {
    field: sorted.find((t) => t.Tag?.tag_kind === 'field')?.Tag?.name ?? '',
    fields: sorted.filter((t) => t.Tag?.tag_kind === 'field').map((t) => t.Tag!.name),
    techs: sorted.filter((t) => t.Tag && t.Tag.tag_kind !== 'field').map((t) => t.Tag!.name),
  }
}

export function latestReview(reviews: ReviewRow[] | undefined): ReviewRow | null {
  return (reviews ?? []).reduce<ReviewRow | null>((a, r) => (!a || r.submission_no > a.submission_no ? r : a), null)
}

/**
 * Trạng thái hiển thị (frontend chỉ có 4 trạng thái — L-01):
 * pending -> Chờ duyệt; approved (+ hidden_at) -> Đã duyệt / Đã ẩn; rejected và expired (quá hạn duyệt) -> Từ chối.
 */
export function toPostStatus(p: Pick<PostBaseRow, 'review_status' | 'hidden_at'>): PostStatus {
  if (p.review_status === 'pending') return 'pending'
  if (p.review_status === 'approved') return p.hidden_at ? 'hidden' : 'approved'
  return 'rejected'
}

export function toReviewInfo(p: Pick<PostBaseRow, 'PostReview' | 'created_at' | 'review_status'>): ReviewInfo {
  const r = latestReview(p.PostReview)
  if (!r) return { submitCount: 1, submittedAt: dateVN(p.created_at) }
  const expired = r.status === 'expired'
  return {
    submitCount: r.submission_no,
    submittedAt: dateVN(r.submitted_at),
    reviewedAt: r.decided_at ? dateVN(r.decided_at) : undefined,
    reviewerId: r.reviewer_id ?? undefined,
    rejectReason: expired ? 'Quá hạn duyệt' : r.status === 'rejected' ? r.ReasonOption?.label ?? undefined : undefined,
    rejectNote: expired ? 'Bài chưa được duyệt trong thời hạn, hãy gửi duyệt lại.' : r.reason_note ?? undefined,
    allowResubmit: r.status === 'rejected' || expired ? (expired ? true : r.allow_resubmit) : undefined,
  }
}

export function toAttachments(rows: AttachmentRow[] | undefined): Attachment[] {
  return [...(rows ?? [])]
    .sort((a, b) => a.created_at.localeCompare(b.created_at))
    .map((a) => ({ id: a.id, name: a.file_name ?? a.label ?? 'Tệp đính kèm', size: formatSize(a.size_bytes), isPublic: a.is_public }))
}

const contents = (rows: ContentRow[] | undefined, kind: string) => byOrder(rows).filter((c) => c.content_kind === kind)
const postedAt = (p: PostBaseRow) => dateVN(p.published_at ?? p.created_at)

export function toProblem(p: ProblemRow): Problem {
  const bp = p.BusinessProblem
  const tags = tagNames(p.PostTag)
  return {
    id: p.id,
    companyId: bp.Company?.owner_id ?? '',
    title: p.title,
    summary: p.summary,
    description: paragraphs(p.description),
    requirements: contents(p.PostContentItem, 'requirement').map((c) => c.title),
    expectedResults: contents(p.PostContentItem, 'deliverable').map((c) => c.title),
    benefits: contents(p.PostContentItem, 'benefit').map((c) => ({ title: c.title, description: c.description ?? '' })),
    field: tags.field,
    skills: tags.techs,
    tags: tags.techs,
    collaboration: COLLABORATION_TYPE_LABEL[bp.collaboration_type],
    deadline: bp.deadline_on,
    teamSize: `${bp.team_size_min} – ${bp.team_size_max} sinh viên`,
    postedAt: postedAt(p),
    views: p.view_count,
    status: toPostStatus(p),
    review: toReviewInfo(p),
    attachments: toAttachments(p.Attachment),
    coverUrl: bp.Company?.logo_url ?? undefined,
    solveStatus: bp.solve_status,
  }
}

type Link = { type?: string; label?: string; url?: string }
const linksOf = (v: unknown): Link[] => (Array.isArray(v) ? (v as Link[]) : [])

function timeline(start: string | null, end: string | null) {
  if (!start) return ''
  const [ys, ms] = start.split('-').map(Number)
  if (!end) return `Từ tháng ${ms}/${ys}`
  const [ye, me] = end.split('-').map(Number)
  return ys === ye ? `Tháng ${ms} – Tháng ${me}/${ye}` : `Tháng ${ms}/${ys} – Tháng ${me}/${ye}`
}

export function toProduct(p: ItemRow): Product {
  const it = p.PortfolioItem
  const tags = tagNames(p.PostTag)
  const highlights = contents(p.PostContentItem, 'highlight')
  // L-18: tác giả = thành viên đang hoạt động của nhóm; U-03: sản phẩm cá nhân (không có nhóm) -> chính người đăng
  const authors = it.team_id
    ? (it.StudentTeam?.TeamMember ?? [])
      .filter((m) => m.membership_status === 'active')
      .sort((a, b) => (a.member_role === b.member_role ? 0 : a.member_role === 'leader' ? -1 : 1))
      .map((m) => m.profile_id)
    : [p.created_by]
  const links = linksOf(it.links)
  const github = links.find((l) => l.type === 'github')?.url
  const demo = links.find((l) => l.type !== 'github')?.url
  const advisor = it.advisor ? [it.advisor.academic_title, it.advisor.full_name].filter(Boolean).join(' ') : undefined
  return {
    id: p.id,
    kind: p.post_type as ProductKind,
    faculty: it.Faculty?.code ?? '',
    title: p.title,
    summary: p.summary,
    description: paragraphs(p.description),
    highlights: highlights.filter((h) => !h.metric_value).map((h) => h.title),
    metrics: highlights.filter((h) => h.metric_value).map((h) => ({ value: h.metric_value!, label: h.title })),
    field: tags.field,
    tech: tags.techs,
    groupId: it.team_id ?? '',   // '' = sản phẩm cá nhân
    authorIds: authors,
    advisor,
    githubUrl: github,
    demoUrl: demo,
    collaboration: it.project_form ? PROJECT_FORM_LABEL[it.project_form] : 'Hợp tác phát triển',
    timeline: timeline(it.started_on, it.finished_on),
    teamSize: `${authors.length} sinh viên`,
    postedAt: postedAt(p),
    views: p.view_count,
    status: toPostStatus(p),
    review: toReviewInfo(p),
    attachments: toAttachments(p.Attachment),
    coverUrl: it.cover_image_url ?? undefined,
  }
}

/** Dòng của bảng Quản lý bài đăng / Duyệt bài (src/api/posts.ts PostRow) */
export function toPostRow(
  p: PostBaseRow & { author: string; proposals?: number; deadline?: string | null },
) {
  const isProblem = p.post_type === 'business_problem'
  return {
    kind: (isProblem ? 'problem' : 'product') as 'problem' | 'product',
    id: p.id,
    title: p.title,
    status: toPostStatus(p),
    category: isProblem ? 'Bài toán' : PRODUCT_KIND_LABEL[p.post_type as ProductKind],
    author: p.author,
    proposals: p.proposals ?? 0,
    deadline: p.deadline ?? undefined,
    postedAt: postedAt(p),
    review: toReviewInfo(p),
    viewHref: isProblem ? `/problems/${p.id}` : `/products/${p.id}`,
    editHref: isProblem ? `/forms/problem?edit=${p.id}` : `/forms/product?edit=${p.id}`,
  }
}
