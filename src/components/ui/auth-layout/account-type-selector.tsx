'use client'

import Link from 'next/link'
import { useState } from 'react'
import Icon from '../icon/icon'

export type AccountType = 'student' | 'company'

/**
 * Công tắc "Sinh viên / Doanh nghiệp" trên màn Đăng ký (mỗi lựa chọn là một route riêng).
 * U-42: `next` (trang quay lại sau khi đăng ký) được giữ khi đổi loại tài khoản.
 * U-67: nền của lựa chọn trượt qua lại (Sliding Pill như thanh tab header), tắt khi "giảm chuyển động".
 * U-71: có `onSelect` thì đổi ngay tại chỗ (form tự đổi loại, đổi địa chỉ bằng history), không chuyển route: trước đây
 * mỗi lần đổi phải chờ tải trang mới, công tắc gắn lại nên nền không trượt liền mạch.
 * U-78: rê chuột / focus lựa chọn còn lại thì nền trượt chậm theo (nhạt hơn), rời chuột thì về lựa chọn đang chọn.
 */
export default function AccountTypeSelector({
  value,
  next,
  hrefFor = (type) => `/register/${type}`,
  onSelect,
}: {
  value: AccountType
  next?: string | null
  /** L-14: trang hoàn tất đăng ký sau Google / Apple dùng đường dẫn riêng */
  hrefFor?: (type: AccountType) => string
  /** Đổi loại tại chỗ (link vẫn giữ href: mở tab mới / không có JS vẫn đúng trang) */
  onSelect?: (type: AccountType, href: string) => void
}) {
  const [hovered, setHovered] = useState<AccountType | null>(null)
  const lit = hovered ?? value
  const query = next ? `?next=${encodeURIComponent(next)}` : ''
  const items = [
    {
      key: 'student' as const,
      label: 'Sinh viên',
      icon: 'graduation-cap' as const,
      href: `${hrefFor('student')}${query}`,
    },
    {
      key: 'company' as const,
      label: 'Doanh nghiệp',
      icon: 'building' as const,
      href: `${hrefFor('company')}${query}`,
    },
  ]
  return (
    <div
      role="tablist"
      aria-label="Loại tài khoản"
      className="relative grid grid-cols-2 gap-1 rounded-control bg-brand-softer p-1"
      onMouseLeave={() => setHovered(null)}
    >
      {/* cột rộng (100% - 2 × p-1 - gap-1) / 2 = 50% - 6px; cột 2 lệch sang 100% + gap-1 */}
      <span
        aria-hidden
        className={`pointer-events-none absolute inset-y-1 left-1 w-[calc(50%-6px)] rounded-lg transition-[transform,background-color,box-shadow] duration-500 ease-smooth motion-reduce:transition-none ${
          lit === value ? 'bg-white shadow-card' : 'bg-white/60 shadow-none'
        }`}
        style={{ transform: lit === 'company' ? 'translateX(calc(100% + 4px))' : 'translateX(0)' }}
      />
      {items.map((i) => {
        const active = i.key === value
        return (
          <Link
            key={i.key}
            href={i.href}
            role="tab"
            aria-selected={active}
            replace
            onMouseEnter={() => setHovered(i.key)}
            onFocus={() => setHovered(i.key)}
            onBlur={() => setHovered(null)}
            onClick={(e) => {
              // mở tab mới (Ctrl / Cmd / chuột giữa) thì để link chạy như thường
              if (!onSelect || e.metaKey || e.ctrlKey || e.shiftKey || e.button !== 0) return
              e.preventDefault()
              if (!active) onSelect(i.key, i.href)
              setHovered(null)
            }}
            className={`relative inline-flex h-9 items-center justify-center gap-2 rounded-lg text-body transition-colors duration-500 ${
              active || i.key === lit ? 'text-brand' : 'text-text-strong'
            }`}
          >
            <Icon name={i.icon} size={16} />
            {/* chữ đậm vô hình giữ chỗ: đổi đậm / thường không làm xê dịch */}
            <span className="grid">
              <span aria-hidden className="invisible col-start-1 row-start-1 font-semibold">
                {i.label}
              </span>
              <span className={`col-start-1 row-start-1 ${active ? 'font-semibold' : 'font-medium'}`}>
                {i.label}
              </span>
            </span>
          </Link>
        )
      })}
    </div>
  )
}
