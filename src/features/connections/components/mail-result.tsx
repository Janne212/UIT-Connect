'use client'

import type { useToast } from '@/components/ui/toast/toast'
import { ApiError } from '@/api/errors'
import type { ConnectionMailDelivery } from '@/types'

/**
 * Báo kết quả một thao tác kết nối kèm email (UC1–UC3): toast thành công của thao tác, kèm câu về email; gửi email lỗi
 * thì thêm một toast lỗi riêng (thao tác chính vẫn đã thành công, email gửi lại được ở chi tiết kết nối).
 */
export function showSendResult(
  toast: ReturnType<typeof useToast>,
  title: string,
  body: string,
  mail: ConnectionMailDelivery,
  mailTo: string,
) {
  const note =
    mail === 'sent'
      ? ` Đã gửi email thông báo tới ${mailTo}.`
      : mail === 'queued'
        ? ' Email thông báo đang chờ gửi (máy chủ chưa cấu hình gửi email).'
        : ''
  toast.show(
    <>
      <strong className="block font-semibold">{title}</strong>
      {body}
      {note}
    </>,
  )
  if (mail === 'failed') {
    toast.show('Chưa gửi được email thông báo. Bạn có thể gửi lại ở mục Email thông báo trong chi tiết kết nối.', 'danger')
  }
}

/** Lỗi của thao tác ghi: ô nào (field) để hiện ngay dưới ô, còn lại hiện cuối popup */
export function fieldError(error: Error | null, field: string) {
  return error instanceof ApiError && error.field === field ? error.message : undefined
}

export function generalError(error: Error | null, fields: string[]) {
  if (!error) return undefined
  return error instanceof ApiError && error.field && fields.includes(error.field) ? undefined : error.message
}
