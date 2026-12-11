'use client'

import type { ReactNode } from 'react'

export interface RadioCardProps {
  name: string
  value: string
  checked: boolean
  onChange: (value: string) => void
  title: ReactNode
  description?: ReactNode
  /** U-45: không chọn được (cả chuột lẫn bàn phím) */
  disabled?: boolean
  /** U-82: false = không có chấm tròn, nội dung căn giữa; ô đang chọn chỉ nhận biết bằng viền + nền */
  indicator?: boolean
  className?: string
}

/**
 * Lựa chọn dạng thẻ (Figma: "Loại nội dung" Project/Product/Paper,
 * popup "Chọn tư cách kết nối", lý do hủy/từ chối).
 */
export default function RadioCard({
  name,
  value,
  checked,
  onChange,
  title,
  description,
  disabled = false,
  indicator = true,
  className = '',
}: RadioCardProps) {
  // Một màu duy nhất cho ô đang chọn (giống mục đang chọn trong dropdown)
  const active = 'border-brand bg-brand-softer'
  // U-82: không có chấm tròn thì vòng focus bàn phím hiện trên cả thẻ
  const layout = indicator
    ? 'items-start gap-2.5'
    : 'flex-col items-center justify-center text-center has-[input:focus-visible]:ring-2 has-[input:focus-visible]:ring-brand/40'
  return (
    <label
      className={`flex ${layout} rounded-control border px-3.5 py-2.5 transition-colors ${
        disabled ? 'cursor-not-allowed opacity-55' : 'cursor-pointer'
      } ${checked ? active : `border-line bg-white ${disabled ? '' : 'hover:border-line-strong'}`} ${className}`}
    >
      <input
        type="radio"
        name={name}
        value={value}
        checked={checked}
        disabled={disabled}
        onChange={() => onChange(value)}
        className="peer sr-only"
      />
      {/* Chấm tròn: dùng viền + bóng đổ vào trong để tâm luôn nằm chính giữa */}
      {indicator && (
        <span
          aria-hidden="true"
          className={`mt-0.5 size-4 shrink-0 rounded-full border-[1.5px] transition-all peer-focus-visible:ring-2 peer-focus-visible:ring-brand/40 ${
            checked ? 'border-brand bg-brand shadow-[inset_0_0_0_3px_var(--color-white)]' : 'border-line-strong bg-white'
          }`}
        />
      )}
      <span className="min-w-0">
        <span className={`block text-body font-semibold ${checked ? 'text-ink' : 'text-text'}`}>{title}</span>
        {description && <span className="mt-0.5 block text-caption text-text-3">{description}</span>}
      </span>
    </label>
  )
}
