'use client'

import type { ReactNode } from 'react'

export interface RadioCardProps {
  name: string
  value: string
  checked: boolean
  onChange: (value: string) => void
  title: ReactNode
  description?: ReactNode
  /** brand: viền xanh dương (form) | info: nền xanh ngọc (popup) */
  tone?: 'brand' | 'info'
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
  tone = 'info',
  className = '',
}: RadioCardProps) {
  const active = tone === 'info' ? 'border-brand bg-info-softer' : 'border-brand bg-brand-softer'
  return (
    <label
      className={`flex cursor-pointer items-start gap-3 rounded-control border px-4 py-3 transition-colors ${
        checked ? active : 'border-line bg-white hover:border-line-strong'
      } ${className}`}
    >
      <input
        type="radio"
        name={name}
        value={value}
        checked={checked}
        onChange={() => onChange(value)}
        className="peer sr-only"
      />
      <span
        aria-hidden="true"
        className={`mt-0.5 inline-flex size-[18px] shrink-0 items-center justify-center rounded-full border-2 transition-colors peer-focus-visible:ring-2 peer-focus-visible:ring-brand/40 ${
          checked ? 'border-brand' : 'border-line-strong'
        }`}
      >
        {checked && <span className="size-2 rounded-full bg-brand" />}
      </span>
      <span className="min-w-0">
        <span className={`block text-body font-semibold ${checked ? 'text-ink' : 'text-text'}`}>{title}</span>
        {description && <span className="mt-0.5 block text-small text-text-3">{description}</span>}
      </span>
    </label>
  )
}
