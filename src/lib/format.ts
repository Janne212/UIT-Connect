/** Các hàm định dạng hiển thị dùng chung */
import { dateVN, daysLeftVN, formatVN } from './time'

/** 2026-10-05 -> 05/10/2026. Thời điểm có múi giờ (từ backend) đổi sang ngày theo giờ Việt Nam trước. */
export function formatDate(iso?: string): string {
  if (!iso) return '-'
  const [y, m, d] = (hasZone(iso) ? dateVN(iso) : iso.slice(0, 10)).split('-')
  return `${d}/${m}/${y}`
}

/** 2026-12-04T10:42:00 -> 10:42 (giờ Việt Nam) */
export function formatTime(iso: string): string {
  if (iso.length <= 10) return ''
  return hasZone(iso) ? formatVN(iso, true).slice(-5) : iso.slice(11, 16)
}

// Chuỗi thời điểm có ghi múi giờ (Z hoặc ±hh:mm) — dữ liệu mock không có, dữ liệu database luôn có
const hasZone = (iso: string) => iso.length > 10 && /(Z|[+-]\d{2}:?\d{2})$/.test(iso)

/** Số ngày còn lại tới hạn (âm = đã quá hạn), tính theo lịch Việt Nam dù máy người dùng ở múi giờ nào (B-09) */
export function daysLeft(deadline: string, now = new Date()): number {
  return daysLeftVN(deadline, now)
}

/** "4 phút trước", "2 ngày trước", "Hôm qua"... */
export function timeAgo(iso: string, now = new Date()): string {
  const diff = (now.getTime() - new Date(iso.length === 10 ? iso + 'T00:00:00' : iso).getTime()) / 1000
  if (diff < 60) return 'Vừa xong'
  if (diff < 3600) return `${Math.floor(diff / 60)} phút trước`
  if (diff < 86_400) return `${Math.floor(diff / 3600)} giờ trước`
  const days = Math.floor(diff / 86_400)
  if (days === 1) return 'Hôm qua'
  if (days < 7) return `${days} ngày trước`
  if (days < 30) return `${Math.floor(days / 7)} tuần trước`
  return formatDate(iso)
}

/** Nhóm thông báo theo mốc thời gian (Figma: HÔM NAY / TUẦN NÀY / TRƯỚC ĐÓ) */
export function timeBucket(iso: string, now = new Date()): 'today' | 'week' | 'older' {
  const days = -daysLeftVN(iso, now) // theo lịch Việt Nam
  if (days <= 0) return 'today'
  if (days < 7) return 'week'
  return 'older'
}

/** Rút gọn danh sách tag: ['a','b','c','d'] -> hiện 2 tag + "+2 tags" */
export function splitTags(tags: string[], visible = 2) {
  return { shown: tags.slice(0, visible), rest: Math.max(0, tags.length - visible) }
}

/** Ghép class, bỏ giá trị rỗng */
export function cx(...classes: (string | false | null | undefined)[]) {
  return classes.filter(Boolean).join(' ')
}

/** Bỏ dấu tiếng Việt để tìm kiếm không phân biệt dấu */
export function normalize(text: string) {
  return text.normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/đ/g, 'd').replace(/Đ/g, 'D').toLowerCase()
}

/**
 * Slug của nhãn (lĩnh vực / công nghệ), cùng cách tính với app.slugify ở database
 * ('C++' -> 'cpp', 'C#' -> 'csharp', 'Trí tuệ nhân tạo (AI)' -> 'tri-tue-nhan-tao-ai'). Database gắn nhãn cho bài theo slug
 * (app.ensure_tag), nên bộ lọc cũng so theo slug: "python", "PyTorch " vẫn khớp nhãn "Python", "PyTorch" (U-84).
 */
export function tagSlug(name: string) {
  return normalize(name.replace(/\+/g, 'p').replace(/#/g, 'sharp'))
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
}

/**
 * U-86: các slug một tên trong danh mục khớp được: cả tên, và từng phần của "Tên (Viết tắt)" hoặc "A / B"
 * ("Large Language Models (LLM)" khớp cả nhãn "LLM"; "ROS / ROS 2" khớp "ROS"). "/" không có khoảng trắng hai bên
 * ("CI/CD") là một tên, không tách.
 */
export function tagSlugs(name: string): string[] {
  const parts = [name]
  const abbr = name.match(/^(.+?)\s*\(([^()]+)\)\s*$/)
  if (abbr) parts.push(abbr[1], abbr[2])
  if (/\s\/\s/.test(name)) parts.push(...name.split(/\s+\/\s+/))
  return [...new Set(parts.map(tagSlug).filter(Boolean))]
}

/** U-86: tên trong `list` mà `name` chỉ tới (khác hoa thường / dấu / khoảng trắng, hoặc là một phần như "NLP", "AI") */
export function canonicalTag(name: string, list: readonly string[]): string | undefined {
  const slug = tagSlug(name)
  if (!slug) return undefined
  return list.find((x) => tagSlug(x) === slug) ?? list.find((x) => tagSlugs(x).includes(slug))
}

/** U-86: đổi từng tên sang tên trong `list` (canonicalTag; không khớp thì giữ), bỏ tên trùng slug */
export function canonicalTags(names: string[], list: readonly string[]): string[] {
  const out: string[] = []
  for (const n of names) {
    const tag = canonicalTag(n, list) ?? n
    if (!out.some((x) => tagSlug(x) === tagSlug(tag))) out.push(tag)
  }
  return out
}

/** U-84: danh sách nhãn của bài có ít nhất một nhãn trong `wanted` (so theo slug như bộ lọc ở database; U-86: kể cả từng phần của tên) */
export function hasAnyTag(tags: (string | undefined)[], wanted: string[]) {
  const want = new Set(wanted.flatMap(tagSlugs))
  return tags.some((t) => !!t && want.has(tagSlug(t)))
}

export function matches(query: string, ...fields: (string | undefined)[]) {
  const q = normalize(query.trim())
  if (!q) return true
  return fields.some((f) => f && normalize(f).includes(q))
}

/** Cắt trang */
export function paginate<T>(items: T[], page: number, pageSize: number) {
  const totalPages = Math.max(1, Math.ceil(items.length / pageSize))
  const current = Math.min(Math.max(1, page), totalPages)
  return {
    items: items.slice((current - 1) * pageSize, current * pageSize),
    page: current,
    totalPages,
    total: items.length,
  }
}
