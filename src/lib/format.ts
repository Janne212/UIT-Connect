/** Các hàm định dạng hiển thị dùng chung */

/** 2026-10-05 -> 05/10/2026 */
export function formatDate(iso?: string): string {
  if (!iso) return '—'
  const [y, m, d] = iso.slice(0, 10).split('-')
  return `${d}/${m}/${y}`
}

/** 2026-12-04T10:42:00 -> 10:42 */
export function formatTime(iso: string): string {
  return iso.length > 10 ? iso.slice(11, 16) : ''
}

function startOfDay(d: Date) {
  return new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime()
}

/** Số ngày còn lại tới hạn (âm = đã quá hạn) */
export function daysLeft(deadline: string, now = new Date()): number {
  const target = new Date(deadline + 'T00:00:00')
  return Math.round((startOfDay(target) - startOfDay(now)) / 86_400_000)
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
  const days = Math.floor((startOfDay(now) - startOfDay(new Date(iso))) / 86_400_000)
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
