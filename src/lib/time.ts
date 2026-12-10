// B-09: lưu thời điểm theo UTC; mọi phép tính theo NGÀY và mọi hiển thị theo giờ Việt Nam (Asia/Ho_Chi_Minh),
// bất kể máy chủ / trình duyệt đặt múi giờ nào. Database dùng app.today_vn() cùng quy ước.
// Module dùng chung cho cả server và trình duyệt (không import 'server-only').

export const VN_TIME_ZONE = 'Asia/Ho_Chi_Minh'

const DAY_MS = 86_400_000

// en-CA cho ra dạng YYYY-MM-DD
const ymdFormatter = new Intl.DateTimeFormat('en-CA', {
  timeZone: VN_TIME_ZONE,
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
})

function toDate(value: Date | string | number): Date {
  return value instanceof Date ? value : new Date(value)
}

/** Ngày theo lịch Việt Nam của một thời điểm, dạng YYYY-MM-DD */
export function dateVN(value: Date | string | number = Date.now()): string {
  return ymdFormatter.format(toDate(value))
}

/** "Hôm nay" theo giờ Việt Nam, dạng YYYY-MM-DD (khớp app.today_vn() của database) */
export function todayVN(now: Date | number = Date.now()): string {
  return dateVN(now)
}

// en-CA + h23 cho ra từng phần năm-tháng-ngày giờ:phút:giây (không có "24:00")
const localFormatter = new Intl.DateTimeFormat('en-CA', {
  timeZone: VN_TIME_ZONE,
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
  hour: '2-digit',
  minute: '2-digit',
  second: '2-digit',
  hourCycle: 'h23',
})

/**
 * Giờ Việt Nam của một thời điểm, dạng YYYY-MM-DDTHH:mm:ss (không ghi múi giờ): quy ước của dữ liệu mẫu
 * (src/api/mock/seed.ts ghi giờ Việt Nam không kèm múi giờ). U-45.
 */
export function localTimeVN(value: Date | string | number = Date.now()): string {
  const p = Object.fromEntries(localFormatter.formatToParts(toDate(value)).map((x) => [x.type, x.value]))
  return `${p.year}-${p.month}-${p.day}T${p.hour}:${p.minute}:${p.second}`
}

/** Cộng / trừ số ngày cho một ngày YYYY-MM-DD (tính trên lịch, không phụ thuộc múi giờ) */
export function addDaysISO(day: string, days: number): string {
  const [y, m, d] = day.split('-').map(Number)
  return new Date(Date.UTC(y, m - 1, d) + days * DAY_MS).toISOString().slice(0, 10)
}

/**
 * Số ngày còn lại tới một hạn (ngày YYYY-MM-DD hoặc thời điểm ISO), tính theo lịch Việt Nam.
 * Hạn là hôm nay -> 0; đã qua -> số âm.
 */
export function daysLeftVN(deadline: string, now: Date | number = Date.now()): number {
  const day = /^\d{4}-\d{2}-\d{2}$/.test(deadline) ? deadline : dateVN(deadline)
  const [y1, m1, d1] = todayVN(now).split('-').map(Number)
  const [y2, m2, d2] = day.split('-').map(Number)
  return Math.round((Date.UTC(y2, m2 - 1, d2) - Date.UTC(y1, m1 - 1, d1)) / DAY_MS)
}

/** Hiển thị ngày theo giờ Việt Nam: 07/12/2026 */
export function formatVN(value: Date | string | number, withTime = false): string {
  const v = typeof value === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(value) ? `${value}T12:00:00+07:00` : value
  return new Intl.DateTimeFormat('vi-VN', {
    timeZone: VN_TIME_ZONE,
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    ...(withTime ? { hour: '2-digit', minute: '2-digit', hour12: false } : {}),
  }).format(toDate(v))
}
