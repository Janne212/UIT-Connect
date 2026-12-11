'use client'

import Icon from '@/components/ui/icon/icon'
import { connectionTtlOptions } from '@/api/connections'
import { formatDate } from '@/lib/format'

/**
 * U-51, U-54: dòng "Hạn phản hồi" ở form tạo kết nối (sinh viên gửi yêu cầu, doanh nghiệp mời sản phẩm). Hạn cố định
 * 7 ngày kể từ ngày gửi (connection_default_ttl_days), người gửi không chọn (U-51 trước cho chọn 3 / 7 / 14 / 30 ngày);
 * chỉ hiện để người gửi biết bên nhận phải phản hồi trước ngày nào.
 */
export default function ResponseDeadlineField() {
  const days = connectionTtlOptions().defaultDays
  const due = formatDate(new Date(Date.now() + days * 86_400_000).toISOString())
  return (
    <div className="flex items-start gap-2.5 rounded-control bg-surface px-4 py-3 text-small text-text-2">
      <Icon name="calendar" size={16} className="mt-0.5 shrink-0 text-brand" />
      <p>
        <span className="font-semibold text-text">Hạn phản hồi: {days} ngày kể từ ngày gửi</span> (gửi hôm nay
        thì hết hạn ngày {due}). Quá hạn mà bên nhận chưa phản hồi thì yêu cầu tự hết hạn.
      </p>
    </div>
  )
}
