import { daysLeftVN } from './time';
// search_tsv lưu không dấu (app.f_unaccent) nên từ khóa phải bỏ dấu trước khi truy vấn.
export function removeDiacritics(input: string): string {
  return input
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/đ/g, 'd')
    .replace(/Đ/g, 'D');
}

// Chuẩn hóa từ khóa: bỏ dấu, bỏ ký tự đặc biệt mà to_tsquery hiểu nhầm, gộp khoảng trắng
export function normalizeKeyword(input: string | undefined | null): string {
  if (!input) return '';
  return removeDiacritics(input)
    .replace(/[^\p{L}\p{N}\s]/gu, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

/**
 * D-03: từ khóa (đã qua normalizeKeyword) -> to_tsquery tìm theo TIỀN TỐ của từng từ: "nguy h" -> "nguy:* & h:*",
 * gõ dở vẫn ra kết quả. normalizeKeyword đã bỏ mọi ký tự đặc biệt nên không chèn được cú pháp tsquery.
 */
export function prefixTsQuery(keyword: string): string {
  return keyword.split(' ').filter(Boolean).map((w) => `${w}:*`).join(' & ');
}

const dateFmt = new Intl.DateTimeFormat('vi-VN', { dateStyle: 'medium', timeZone: 'Asia/Ho_Chi_Minh' });
const dateTimeFmt = new Intl.DateTimeFormat('vi-VN', {
  dateStyle: 'short',
  timeStyle: 'short',
  timeZone: 'Asia/Ho_Chi_Minh',
});

export function formatDate(value: string | null | undefined): string {
  return value ? dateFmt.format(new Date(value)) : '—';
}

export function formatDateTime(value: string | null | undefined): string {
  return value ? dateTimeFmt.format(new Date(value)) : '—';
}

/**
 * Đích chuyển hướng lấy từ tham số (?next=…): chỉ nhận đường dẫn NỘI BỘ, ngược lại trả `fallback`.
 * So origin sau khi chuẩn hóa URL như trình duyệt, nên chặn cả `//evil.com`, `/\evil.com`, `/<tab>/evil.com`.
 */
export function safeInternalPath(next: string | null | undefined, fallback: string): string {
  if (!next || !next.startsWith('/')) return fallback;
  try {
    const base = 'https://uit-connect.invalid';
    const url = new URL(next, base);
    return url.origin === base ? `${url.pathname}${url.search}${url.hash}` : fallback;
  } catch {
    return fallback;
  }
}

export function cn(...classes: Array<string | false | null | undefined>): string {
  return classes.filter(Boolean).join(' ');
}

// Tên tệp an toàn cho đường dẫn Storage: {connectionId}/{uuid}-{tên đã làm sạch}
export function sanitizeFileName(name: string): string {
  const cleaned = removeDiacritics(name)
    .replace(/[^a-zA-Z0-9._-]+/g, '-')
    .replace(/-+/g, '-')
    .replace(/^-|-$/g, '');
  return (cleaned || 'tep').slice(-120);
}

// Đối số RPC kiểu "string" do supabase gen types sinh ra nhưng tham số SQL nhận NULL.
// PostgREST truyền null đúng nghĩa SQL NULL, nên ép kiểu ở một chỗ duy nhất cho dễ kiểm.
export function sqlNull<T>(value: T | null | undefined): T {
  return (value ?? null) as T;
}

export function toArray(values: FormDataEntryValue[]): string[] {
  return values.map(String).map((v) => v.trim()).filter(Boolean);
}

// "Còn N ngày" tới một ngày (giờ Việt Nam); âm = đã quá hạn
export function daysLeft(date: string | null | undefined): number {
  return date ? daysLeftVN(date) : 0;
}

export function formatVnd(value: number | null | undefined): string {
  return value == null ? '—' : `${new Intl.NumberFormat('vi-VN').format(value)} đ`;
}
