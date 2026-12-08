import type { Attachment } from '@/types'
import { BACKEND } from './backend/config'
import { readMockFile } from './mock/files'

/**
 * U-22: tải tệp đính kèm của bài đăng.
 * - Supabase: /attachments/<id> (RPC attachment_link kiểm tra quyền, khách gặp tệp không công khai thì sang đăng nhập).
 * - Dữ liệu mẫu: không có đường dẫn, dùng downloadAttachment() đọc tệp trong IndexedDB.
 */
export function attachmentHref(a: Attachment): string | undefined {
  return BACKEND && a.id ? `/attachments/${a.id}` : undefined
}

/** Chế độ dữ liệu mẫu: tải tệp về máy. Trả false nếu tệp không có nội dung (tệp của dữ liệu mẫu ban đầu) */
export async function downloadAttachment(a: Attachment): Promise<boolean> {
  const blob = a.id ? await readMockFile(a.id) : undefined
  if (!blob) return false
  const url = URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.href = url
  link.download = a.name
  document.body.appendChild(link)
  link.click()
  link.remove()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
  return true
}
