'use client'

import Link from 'next/link'
import Icon from '../icon/icon'

export type AccountType = 'student' | 'company'

/**
 * Công tắc "Sinh viên / Doanh nghiệp" trên màn Đăng ký (mỗi lựa chọn là một route riêng).
 * U-42: `next` (trang quay lại sau khi đăng ký) được giữ khi đổi loại tài khoản.
 */
export default function AccountTypeSelector({
  value,
  next,
  hrefFor = (type) => `/register/${type}`,
}: {
  value: AccountType
  next?: string | null
  /** L-14: trang hoàn tất đăng ký sau Google / Apple dùng đường dẫn riêng */
  hrefFor?: (type: AccountType) => string
}) {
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
      className="grid grid-cols-2 gap-1 rounded-control bg-brand-softer p-1"
    >
      {items.map((i) => {
        const active = i.key === value
        return (
          <Link
            key={i.key}
            href={i.href}
            role="tab"
            aria-selected={active}
            replace
            className={`inline-flex h-9 items-center justify-center gap-2 rounded-lg text-body transition-colors ${
              active
                ? 'bg-white font-semibold text-brand shadow-card'
                : 'font-medium text-text-strong hover:text-brand'
            }`}
          >
            <Icon name={i.icon} size={16} />
            {i.label}
          </Link>
        )
      })}
    </div>
  )
}
