'use client'

import FormField from '@/components/ui/formfield/formfield'
import Select from '@/components/ui/input/select'
import { connectionTtlOptions } from '@/api/connections'
import { formatDate } from '@/lib/format'

/**
 * U-51: ô "Hạn phản hồi" ở form tạo kết nối (sinh viên gửi yêu cầu, doanh nghiệp mời sản phẩm). Lựa chọn theo
 * SystemSetting (connection_ttl_options_days; mặc định connection_default_ttl_days). Trước đây không có ô này: mọi
 * yêu cầu dùng hạn mặc định, người gửi cũng không biết bên nhận phải phản hồi trước ngày nào.
 */
export default function ResponseDeadlineField({
  id,
  value,
  onChange,
  error,
}: {
  id: string
  /** Số ngày */
  value: number
  onChange: (days: number) => void
  error?: string
}) {
  const { options, defaultDays } = connectionTtlOptions()
  const due = formatDate(new Date(Date.now() + value * 86_400_000).toISOString())
  return (
    <FormField
      label="Hạn phản hồi"
      htmlFor={id}
      required
      hint={`Bên nhận cần phản hồi trước ${due}. Quá hạn mà chưa phản hồi thì yêu cầu tự hết hạn.`}
      error={error}
    >
      <Select
        id={id}
        value={String(value)}
        invalid={!!error}
        options={options.map((d) => ({ value: String(d), label: d === defaultDays ? `${d} ngày (mặc định)` : `${d} ngày` }))}
        onChange={(e) => onChange(Number(e.target.value))}
      />
    </FormField>
  )
}
